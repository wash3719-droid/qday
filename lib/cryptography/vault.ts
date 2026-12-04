/**
 * QVault package format v1.
 *
 *   offset  size   field
 *   0       4      magic "QDAY"
 *   4       1      format version (1)
 *   5       1      suite (1 = ML-KEM-768 + HKDF-SHA-256 + AES-256-GCM)
 *   6       2      reserved, zero
 *   8       1088   ML-KEM-768 ciphertext (encapsulated key)
 *   1096    32     HKDF salt (random)
 *   1128    12     AES-GCM nonce (random)
 *   1140    ...    AES-256-GCM ciphertext followed by the 16-byte tag
 *
 * Bytes 0..1139 are authenticated as AES-GCM additional data.
 * Plaintext layout: u32 big-endian metadata length, UTF-8 JSON metadata, then the content.
 *
 * Every package uses a fresh encapsulation, so every AES key is used for exactly one nonce.
 * Runs entirely on the caller's device: nothing in this module performs network I/O.
 */
import { ml_kem768 } from "@noble/post-quantum/ml-kem.js";

export const MAGIC = new Uint8Array([0x51, 0x44, 0x41, 0x59]); // "QDAY"
export const FORMAT_VERSION = 1;
export const SUITE_MLKEM768_AES256GCM = 1;
export const PUBLIC_KEY_BYTES = 1184;
export const SECRET_KEY_BYTES = 2400;
export const KEM_CT_BYTES = 1088;
const SALT_BYTES = 32;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
export const HEADER_BYTES = 8 + KEM_CT_BYTES + SALT_BYTES + NONCE_BYTES;
export const MAX_CONTENT_BYTES = 64 * 1024 * 1024;
const HKDF_INFO = new TextEncoder().encode("QDAY-VAULT v1 ML-KEM-768 AES-256-GCM");

export type VaultErrorCode = "bad_key" | "bad_package" | "unsupported" | "auth_failed" | "too_large";
export class VaultError extends Error {
  constructor(public code: VaultErrorCode, message: string) {
    super(message);
    this.name = "VaultError";
  }
}

export interface VaultMeta {
  type: "text" | "file";
  name?: string;
  mime?: string;
  created: string;
}
export type StepFn = (step: string, ms: number) => void;

const subtle = () => {
  const s = globalThis.crypto?.subtle;
  if (!s) throw new VaultError("unsupported", "This browser does not provide the Web Crypto API. Use a current browser over HTTPS or localhost.");
  return s;
};
const random = (n: number) => globalThis.crypto.getRandomValues(new Uint8Array(n));
const buf = (u: Uint8Array) => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;

export function generateKeyPair(): { publicKey: Uint8Array; secretKey: Uint8Array } {
  // keygen() draws its 64-byte seed from crypto.getRandomValues.
  const { publicKey, secretKey } = ml_kem768.keygen();
  return { publicKey, secretKey };
}

/** The public key is stored inside an ML-KEM secret key (FIPS 203: dk = dk_pke || ek || H(ek) || z). */
export function publicFromSecret(secretKey: Uint8Array): Uint8Array {
  if (secretKey.length !== SECRET_KEY_BYTES) throw new VaultError("bad_key", "Private key has the wrong length for ML-KEM-768.");
  return secretKey.slice(1152, 1152 + PUBLIC_KEY_BYTES);
}

export async function fingerprint(publicKey: Uint8Array): Promise<string> {
  const d = new Uint8Array(await subtle().digest("SHA-256", buf(publicKey)));
  return Array.from(d.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("").replace(/(.{4})(?=.)/g, "$1 ");
}

async function deriveKey(sharedSecret: Uint8Array, salt: Uint8Array): Promise<CryptoKey> {
  const ikm = await subtle().importKey("raw", buf(sharedSecret), "HKDF", false, ["deriveKey"]);
  return subtle().deriveKey({ name: "HKDF", hash: "SHA-256", salt: buf(salt), info: buf(HKDF_INFO) }, ikm, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

const time = async <T>(fn: () => T | Promise<T>): Promise<[T, number]> => {
  const t = performance.now();
  const v = await fn();
  return [v, performance.now() - t];
};

export async function encrypt(content: Uint8Array, meta: VaultMeta, recipientPublicKey: Uint8Array, onStep: StepFn = () => {}): Promise<Uint8Array> {
  if (recipientPublicKey.length !== PUBLIC_KEY_BYTES) throw new VaultError("bad_key", "Recipient public key has the wrong length for ML-KEM-768.");
  if (content.length > MAX_CONTENT_BYTES) throw new VaultError("too_large", "Content is larger than the 64 MB limit of this tool.");

  let kem: { cipherText: Uint8Array; sharedSecret: Uint8Array };
  let ms: number;
  try {
    [kem, ms] = await time(() => ml_kem768.encapsulate(recipientPublicKey));
  } catch {
    throw new VaultError("bad_key", "The recipient public key is not a valid ML-KEM-768 key.");
  }
  onStep("Encapsulated a fresh shared secret (ML-KEM-768)", ms);

  const salt = random(SALT_BYTES);
  const nonce = random(NONCE_BYTES);
  const [key, kms] = await time(() => deriveKey(kem.sharedSecret, salt));
  kem.sharedSecret.fill(0);
  onStep("Derived the AES-256 key (HKDF-SHA-256)", kms);

  const header = new Uint8Array(HEADER_BYTES);
  header.set(MAGIC, 0);
  header[4] = FORMAT_VERSION;
  header[5] = SUITE_MLKEM768_AES256GCM;
  header.set(kem.cipherText, 8);
  header.set(salt, 8 + KEM_CT_BYTES);
  header.set(nonce, 8 + KEM_CT_BYTES + SALT_BYTES);

  const metaBytes = new TextEncoder().encode(JSON.stringify(meta));
  const plain = new Uint8Array(4 + metaBytes.length + content.length);
  new DataView(plain.buffer).setUint32(0, metaBytes.length, false);
  plain.set(metaBytes, 4);
  plain.set(content, 4 + metaBytes.length);

  const [ct, ems] = await time(() => subtle().encrypt({ name: "AES-GCM", iv: buf(nonce), additionalData: buf(header), tagLength: 128 }, key, buf(plain)));
  plain.fill(0);
  onStep(`Encrypted and authenticated ${content.length.toLocaleString("en-US")} bytes (AES-256-GCM)`, ems);

  const out = new Uint8Array(HEADER_BYTES + ct.byteLength);
  out.set(header, 0);
  out.set(new Uint8Array(ct), HEADER_BYTES);
  return out;
}

export async function decrypt(pkg: Uint8Array, secretKey: Uint8Array, onStep: StepFn = () => {}): Promise<{ meta: VaultMeta; content: Uint8Array }> {
  if (secretKey.length !== SECRET_KEY_BYTES) throw new VaultError("bad_key", "Private key has the wrong length for ML-KEM-768.");
  if (pkg.length < HEADER_BYTES + TAG_BYTES + 4 || !MAGIC.every((b, i) => pkg[i] === b)) {
    throw new VaultError("bad_package", "This is not a QVault package, or it is truncated.");
  }
  if (pkg[4] !== FORMAT_VERSION || pkg[5] !== SUITE_MLKEM768_AES256GCM) {
    throw new VaultError("unsupported", `Unsupported package version ${pkg[4]} or cipher suite ${pkg[5]}.`);
  }
  const header = pkg.subarray(0, HEADER_BYTES);
  const kemCt = pkg.subarray(8, 8 + KEM_CT_BYTES);
  const salt = pkg.subarray(8 + KEM_CT_BYTES, 8 + KEM_CT_BYTES + SALT_BYTES);
  const nonce = pkg.subarray(8 + KEM_CT_BYTES + SALT_BYTES, HEADER_BYTES);

  let shared: Uint8Array;
  let ms: number;
  try {
    // decapsulate() wipes the key it is given, so hand it a copy.
    [shared, ms] = await time(() => ml_kem768.decapsulate(kemCt.slice(), secretKey.slice()));
  } catch {
    throw new VaultError("bad_key", "The private key is not a valid ML-KEM-768 key.");
  }
  onStep("Decapsulated the shared secret (ML-KEM-768)", ms);
  const [key, kms] = await time(() => deriveKey(shared, salt));
  shared.fill(0);
  onStep("Derived the AES-256 key (HKDF-SHA-256)", kms);

  let plainBuf: ArrayBuffer;
  let dms: number;
  try {
    [plainBuf, dms] = await time(() => subtle().decrypt({ name: "AES-GCM", iv: buf(nonce), additionalData: buf(header), tagLength: 128 }, key, buf(pkg.subarray(HEADER_BYTES))));
  } catch {
    // ML-KEM rejects implicitly: a wrong key yields a different secret, which surfaces here.
    throw new VaultError("auth_failed", "Authentication failed. Either this is not the private key the package was encrypted to, or the package was modified. Nothing was decrypted.");
  }
  onStep("Verified the authentication tag and decrypted (AES-256-GCM)", dms);

  const plain = new Uint8Array(plainBuf);
  const metaLen = new DataView(plainBuf).getUint32(0, false);
  if (metaLen > plain.length - 4 || metaLen > 4096) throw new VaultError("bad_package", "The package contents are malformed.");
  let meta: VaultMeta;
  try {
    meta = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(plain.subarray(4, 4 + metaLen)));
  } catch {
    throw new VaultError("bad_package", "The package metadata is malformed.");
  }
  if (meta.type !== "text" && meta.type !== "file") throw new VaultError("bad_package", "The package metadata is malformed.");
  return { meta, content: plain.slice(4 + metaLen) };
}

/* ---------- encodings ---------- */

export function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export function fromBase64(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 !== 0) throw new VaultError("bad_package", "The text is not valid base64.");
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const ARMOR_BEGIN = "-----BEGIN QDAY VAULT MESSAGE-----";
const ARMOR_END = "-----END QDAY VAULT MESSAGE-----";

export function armor(pkg: Uint8Array): string {
  const body = toBase64(pkg).replace(/(.{64})/g, "$1\n").trimEnd();
  return `${ARMOR_BEGIN}\n${body}\n${ARMOR_END}`;
}
export function dearmor(text: string): Uint8Array {
  const m = text.match(/-----BEGIN QDAY VAULT MESSAGE-----([\s\S]*?)-----END QDAY VAULT MESSAGE-----/);
  if (!m) throw new VaultError("bad_package", "No QVault message found. Paste the whole block, including the BEGIN and END lines.");
  return fromBase64(m[1]);
}

/* ---------- key files ---------- */

export interface KeyFile {
  format: "qday-vault-key";
  version: 1;
  type: "public" | "private";
  algorithm: "ML-KEM-768";
  key: string;
  created?: string;
}

export function exportKey(type: "public" | "private", key: Uint8Array, created?: string): string {
  const file: KeyFile = { format: "qday-vault-key", version: 1, type, algorithm: "ML-KEM-768", key: toBase64(key), created };
  return JSON.stringify(file, null, 2);
}

/** Accepts a QVault key file, or a bare base64 key. Validates algorithm and length. */
export function importKey(text: string): { type: "public" | "private"; key: Uint8Array } {
  const trimmed = text.trim();
  let b64 = trimmed;
  let declared: "public" | "private" | null = null;
  if (trimmed.startsWith("{")) {
    let file: Partial<KeyFile>;
    try {
      file = JSON.parse(trimmed);
    } catch {
      throw new VaultError("bad_key", "The key file is not valid JSON.");
    }
    if (file.format !== "qday-vault-key" || file.algorithm !== "ML-KEM-768" || typeof file.key !== "string") {
      throw new VaultError("bad_key", "This is not a QVault ML-KEM-768 key file.");
    }
    if (file.version !== 1) throw new VaultError("unsupported", `Unsupported key file version ${file.version}.`);
    b64 = file.key;
    declared = file.type === "private" ? "private" : file.type === "public" ? "public" : null;
  }
  let key: Uint8Array;
  try {
    key = fromBase64(b64);
  } catch {
    throw new VaultError("bad_key", "The key is not valid base64.");
  }
  const type = key.length === PUBLIC_KEY_BYTES ? "public" : key.length === SECRET_KEY_BYTES ? "private" : null;
  if (!type) throw new VaultError("bad_key", `Key is ${key.length} bytes. An ML-KEM-768 public key is ${PUBLIC_KEY_BYTES} bytes and a private key is ${SECRET_KEY_BYTES}.`);
  if (declared && declared !== type) throw new VaultError("bad_key", "The key file's declared type does not match the key length.");
  return { type, key };
}
