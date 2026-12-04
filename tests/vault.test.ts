import { describe, expect, it } from "vitest";
import {
  armor, dearmor, decrypt, encrypt, exportKey, fingerprint, generateKeyPair, importKey, publicFromSecret,
  HEADER_BYTES, PUBLIC_KEY_BYTES, SECRET_KEY_BYTES, VaultError,
} from "@/lib/cryptography/vault";

const text = (s: string) => new TextEncoder().encode(s);
const meta = { type: "text" as const, created: "2026-01-01T00:00:00.000Z" };
async function code(p: Promise<unknown>) {
  try { await p; return "no error"; } catch (e) { return e instanceof VaultError ? e.code : `other: ${e}`; }
}

describe("qvault", () => {
  const alice = generateKeyPair();
  const bob = generateKeyPair();

  it("generates ML-KEM-768 keys of the standard sizes", async () => {
    expect(alice.publicKey.length).toBe(PUBLIC_KEY_BYTES);
    expect(alice.secretKey.length).toBe(SECRET_KEY_BYTES);
    expect(Array.from(publicFromSecret(alice.secretKey))).toEqual(Array.from(alice.publicKey));
    expect(await fingerprint(alice.publicKey)).toMatch(/^([0-9a-f]{4} ){3}[0-9a-f]{4}$/);
    expect(await fingerprint(alice.publicKey)).not.toBe(await fingerprint(bob.publicKey));
  });

  it("round-trips text, including through armor", async () => {
    const steps: string[] = [];
    const pkg = await encrypt(text("héllo quantum ✓"), meta, alice.publicKey, (s) => steps.push(s));
    expect(steps.length).toBe(3);
    const out = await decrypt(dearmor(armor(pkg)), alice.secretKey);
    expect(new TextDecoder().decode(out.content)).toBe("héllo quantum ✓");
    expect(out.meta.type).toBe("text");
  });

  it("round-trips a binary file with its name, and an empty file", async () => {
    const data = new Uint8Array(300_000).map((_, i) => (i * 31 + 7) & 255);
    const pkg = await encrypt(data, { type: "file", name: "photo.bin", mime: "application/octet-stream", created: meta.created }, alice.publicKey);
    const out = await decrypt(pkg, alice.secretKey);
    expect(out.meta.name).toBe("photo.bin");
    expect(out.content.length).toBe(data.length);
    expect(out.content.every((b, i) => b === data[i])).toBe(true);
    const empty = await decrypt(await encrypt(new Uint8Array(0), meta, alice.publicKey), alice.secretKey);
    expect(empty.content.length).toBe(0);
  });

  it("uses fresh encapsulation, salt and nonce for every package", async () => {
    const a = await encrypt(text("same"), meta, alice.publicKey);
    const b = await encrypt(text("same"), meta, alice.publicKey);
    expect(Array.from(a.subarray(8, HEADER_BYTES))).not.toEqual(Array.from(b.subarray(8, HEADER_BYTES)));
    expect(Array.from(a.subarray(HEADER_BYTES))).not.toEqual(Array.from(b.subarray(HEADER_BYTES)));
  });

  it("rejects the wrong private key", async () => {
    const pkg = await encrypt(text("secret"), meta, alice.publicKey);
    expect(await code(decrypt(pkg, bob.secretKey))).toBe("auth_failed");
  });

  it("rejects modification anywhere in the package", async () => {
    const pkg = await encrypt(text("secret message"), meta, alice.publicKey);
    for (const i of [6, 20, 1100, 1130, HEADER_BYTES + 2, pkg.length - 1]) {
      const bad = pkg.slice();
      bad[i] ^= 1;
      expect(await code(decrypt(bad, alice.secretKey)), `byte ${i}`).toBe("auth_failed");
    }
    expect(await code(decrypt(pkg.slice(0, pkg.length - 5), alice.secretKey))).toBe("auth_failed");
  });

  it("rejects malformed packages, versions and keys", async () => {
    const pkg = await encrypt(text("x"), meta, alice.publicKey);
    expect(await code(decrypt(text("not a package at all"), alice.secretKey))).toBe("bad_package");
    expect(await code(decrypt(pkg.slice(0, 500), alice.secretKey))).toBe("bad_package");
    const v2 = pkg.slice(); v2[4] = 2;
    expect(await code(decrypt(v2, alice.secretKey))).toBe("unsupported");
    expect(await code(decrypt(pkg, alice.publicKey))).toBe("bad_key");
    expect(await code(encrypt(text("x"), meta, new Uint8Array(10)))).toBe("bad_key");
    expect(() => dearmor("hello")).toThrow(VaultError);
    expect(() => dearmor("-----BEGIN QDAY VAULT MESSAGE-----\n!!!\n-----END QDAY VAULT MESSAGE-----")).toThrow(VaultError);
  });

  it("exports and imports keys, and rejects bad key files", () => {
    const pub = importKey(exportKey("public", alice.publicKey));
    expect(pub.type).toBe("public");
    expect(Array.from(pub.key)).toEqual(Array.from(alice.publicKey));
    expect(importKey(exportKey("private", alice.secretKey)).type).toBe("private");
    expect(() => importKey("{bad json")).toThrow(VaultError);
    expect(() => importKey(JSON.stringify({ format: "other" }))).toThrow(VaultError);
    expect(() => importKey("AAAA")).toThrow(VaultError);
    expect(() => importKey(exportKey("public", alice.secretKey))).toThrow(VaultError);
  });

  it("does not consume the caller's private key", async () => {
    const pkg = await encrypt(text("again"), meta, alice.publicKey);
    await decrypt(pkg, alice.secretKey);
    expect(new TextDecoder().decode((await decrypt(pkg, alice.secretKey)).content)).toBe("again");
  });
});
