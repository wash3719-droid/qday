import { ed25519 } from "@noble/curves/ed25519.js";
import { jsonRpc } from "@/lib/http";
import type { ParsedSolana } from "@/lib/validation/address";
import type { ClassificationCode, EvidenceItem, KeyState, ScanResult, TxItem } from "@/types/scan";
import { classification, formatUnits, NOT_EXPLOITABLE_TODAY, NO_PQ_CLAIM } from "../shared";

const SYSTEM_PROGRAM = "11111111111111111111111111111111";
const KNOWN_OWNERS: Record<string, string> = {
  [SYSTEM_PROGRAM]: "System Program",
  TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA: "SPL Token Program",
  TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb: "Token-2022 Program",
  Stake11111111111111111111111111111111111111: "Stake Program",
  Vote111111111111111111111111111111111111111: "Vote Program",
  Config1111111111111111111111111111111111111: "Config Program",
  BPFLoaderUpgradeab1e11111111111111111111111: "BPF Upgradeable Loader",
  BPFLoader2111111111111111111111111111111111: "BPF Loader 2",
  NativeLoader1111111111111111111111111111111: "Native Loader",
};

export const SIGNATURE_LIMIT = 100;

export function solanaRpc(): { url: string; name: string } {
  const custom = process.env.SOLANA_RPC_URL?.trim();
  if (custom) return { url: custom, name: "Solana RPC (custom endpoint)" };
  const helius = process.env.HELIUS_API_KEY?.trim();
  if (helius) return { url: `https://mainnet.helius-rpc.com/?api-key=${encodeURIComponent(helius)}`, name: "Helius RPC" };
  return { url: "https://api.mainnet-beta.solana.com", name: "Solana public RPC (api.mainnet-beta.solana.com)" };
}

export function isOnCurve(bytes: Uint8Array): boolean {
  try {
    ed25519.Point.fromBytes(bytes);
    return true;
  } catch {
    return false;
  }
}

interface AccountValue {
  lamports: number;
  owner: string;
  executable: boolean;
  space?: number;
  data: { program?: string; parsed?: { type?: string } } | [string, string];
}
interface SignatureInfo { signature: string; blockTime: number | null; err: unknown }

export interface SolanaFacts {
  account: AccountValue | null;
  signatures: SignatureInfo[] | null;
  signaturesError: string | null;
  /** A transaction in which this address appears as a signer, if one was found. */
  signedTx: string | null;
  provider: string;
}

export async function fetchSolanaFacts(parsed: ParsedSolana): Promise<SolanaFacts> {
  const { url, name } = solanaRpc();
  const info = await jsonRpc<{ value: AccountValue | null }>(name, url, "getAccountInfo", [parsed.address, { encoding: "jsonParsed", commitment: "finalized" }]);
  let signatures: SignatureInfo[] | null = null;
  let signaturesError: string | null = null;
  try {
    signatures = await jsonRpc<SignatureInfo[]>(name, url, "getSignaturesForAddress", [parsed.address, { limit: SIGNATURE_LIMIT }]);
  } catch (err) {
    signaturesError = (err as Error).message;
  }
  let signedTx: string | null = null;
  const isWallet = info.value?.owner === SYSTEM_PROGRAM && !info.value.executable && isOnCurve(parsed.bytes);
  if (isWallet && signatures?.length) {
    for (const s of signatures.slice(0, 2)) {
      try {
        const tx = await jsonRpc<{ transaction: { message: { accountKeys: { pubkey: string; signer: boolean }[] } } } | null>(
          name, url, "getTransaction", [s.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }],
        );
        if (tx?.transaction.message.accountKeys.some((k) => k.pubkey === parsed.address && k.signer)) {
          signedTx = s.signature;
          break;
        }
      } catch {
        break; // optional evidence; do not spend more of the rate limit
      }
    }
  }
  return { account: info.value, signatures, signaturesError, signedTx, provider: name };
}

export function analyzeSolana(parsed: ParsedSolana, f: SolanaFacts): Omit<ScanResult, "scannedAt" | "cached"> {
  const onCurve = isOnCurve(parsed.bytes);
  const acct = f.account;
  const ownerName = acct ? KNOWN_OWNERS[acct.owner] ?? null : null;
  const parsedType = acct && !Array.isArray(acct.data) ? acct.data.parsed?.type ?? null : null;
  const txUrl = (s: string) => `https://explorer.solana.com/tx/${s}`;
  const evidence: EvidenceItem[] = [
    { label: "Ed25519 curve check", value: onCurve ? "On curve: can be a public key" : "Off curve: cannot be a public key", verified: true },
  ];
  if (acct) {
    evidence.push({ label: "Owner program", value: ownerName ? `${ownerName} (${acct.owner})` : acct.owner, mono: true });
    evidence.push({ label: "Executable", value: acct.executable ? "Yes" : "No" });
    if (typeof acct.space === "number") evidence.push({ label: "Data size", value: `${acct.space} bytes`, mono: true });
  } else {
    evidence.push({ label: "Account state", value: "No account exists at this address" });
  }

  const explanation: string[] = [];
  const limitations: string[] = [];
  let code: ClassificationCode;
  let keyState: KeyState;
  let summary: string;
  let addressType: ScanResult["addressType"];
  let algorithm: ScanResult["algorithm"] = { name: "Not applicable", detail: "This account is not controlled by its own key pair." };

  if (!onCurve) {
    code = "not_applicable";
    keyState = "no_key";
    addressType = {
      code: "pda",
      label: acct ? "Program-derived address (PDA)" : "Off-curve address",
      description: "An address deliberately placed off the Ed25519 curve so that no private key can exist for it.",
    };
    summary = "This address is not a point on the Ed25519 curve, so no private key exists for it and key exposure does not apply.";
    explanation.push(
      "Program-derived addresses are produced by hashing seeds with a program id and rejecting any result that lands on the curve. Only the deriving program can authorise actions for them.",
      "Its quantum exposure is inherited from the program's own authorities and from the wallets that are allowed to instruct that program.",
    );
  } else if (!acct) {
    code = "insufficient_data";
    keyState = "unknown";
    addressType = { code: "none", label: "No account on-chain", description: "The address is a valid curve point, but no account currently exists there." };
    summary = "No account exists at this address, so QuantDash cannot tell whether it is a wallet. If it is, the address itself is the public key.";
    explanation.push("Solana removes accounts that hold no lamports. An empty address may be an unused wallet, a wallet that was emptied, or a closed program-owned account. The chain state does not say which.");
    algorithm = { name: "Ed25519, if this is a wallet", detail: "Edwards-curve signatures over Curve25519" };
  } else if (acct.executable) {
    code = "not_applicable";
    keyState = "no_key";
    addressType = { code: "program", label: "Program (executable account)", description: "Deployed on-chain code." };
    summary = "This is a deployed program. It does not sign with a key of its own.";
    explanation.push("Programs are invoked by transactions; they are not signers. A program's exposure sits with its upgrade authority, which is a separate account.");
  } else if (acct.owner === SYSTEM_PROGRAM && (acct.space ?? 0) === 0) {
    code = "exposed";
    keyState = "is_address";
    addressType = { code: "wallet", label: "System account (wallet)", description: "An ordinary signing account owned by the System Program." };
    algorithm = { name: "Ed25519", detail: "Edwards-curve signatures over Curve25519" };
    summary = "This is an ordinary signing account. On Solana the address is the Ed25519 public key itself, so it is public by construction.";
    evidence.unshift({ label: "Public key (the address, base58)", value: parsed.address, mono: true });
    if (f.signedTx) evidence.push({ label: "Appears as signer in", value: f.signedTx, mono: true, href: txUrl(f.signedTx) });
    explanation.push(
      "Solana does not hash public keys into addresses. A wallet address is the 32-byte Ed25519 public key in base58, so anyone who knows the address knows the key, whether or not the account has ever signed.",
      "Ed25519 relies on the hardness of the elliptic-curve discrete logarithm, the same class of problem Shor's algorithm addresses for secp256k1.",
    );
  } else {
    code = "not_applicable";
    keyState = "no_key";
    const kind = acct.owner === SYSTEM_PROGRAM ? "nonce account" : parsedType ? `${parsedType} account` : "data account";
    addressType = {
      code: "program_owned",
      label: `Program-owned ${kind}`,
      description: `State owned by ${ownerName ?? "a program"}. It holds data and is not a wallet.`,
    };
    summary = `This account stores data for ${ownerName ?? "a program"}. It is controlled through that program, not by signing with this address.`;
    explanation.push(
      "The address is a valid curve point, which usually means a throwaway key pair was used once to create the account. After creation, the owning program decides who can change it, typically an authority wallet recorded in the account data.",
      "Scan the authority or owner wallet to assess the key that actually controls these funds or this state.",
    );
  }

  explanation.push(NOT_EXPLOITABLE_TODAY, NO_PQ_CLAIM);

  const sigs = f.signatures;
  const items: TxItem[] = (sigs ?? []).map((s) => ({
    id: s.signature,
    timestamp: s.blockTime,
    direction: "unknown",
    amount: null,
    href: txUrl(s.signature),
    failed: s.err !== null,
  }));
  const complete = !!sigs && sigs.length < SIGNATURE_LIMIT;
  let note: string;
  if (!sigs) {
    note = `Transaction history is unavailable: ${f.signaturesError}`;
    limitations.push("The signature list could not be retrieved, so activity is not shown. Account type and balance are unaffected.");
  } else if (complete) {
    note = `All ${sigs.length} transactions that reference this address were retrieved.`;
  } else {
    note = `Showing the ${SIGNATURE_LIMIT} most recent transactions that reference this address. Older activity exists and was not retrieved.`;
    limitations.push(`History is limited to the ${SIGNATURE_LIMIT} most recent signatures. Public RPC nodes may also prune older history.`);
  }
  if (sigs) limitations.push("Solana's signature list shows transactions that reference the address, without direction or amount.");

  return {
    address: parsed.address,
    network: "solana",
    addressType,
    balance: acct ? { amount: formatUnits(BigInt(acct.lamports), 9), symbol: "SOL" } : { amount: "0", symbol: "SOL" },
    algorithm,
    keyState,
    classification: classification(code),
    summary,
    evidence,
    explanation,
    limitations,
    history: { totalCount: complete && sigs ? sigs.length : null, fetchedCount: items.length, complete, items, note },
    sources: [{ name: f.provider, url: `https://explorer.solana.com/address/${parsed.address}` }],
  };
}
