import { CLASSIFICATION_LABEL, type ClassificationCode } from "@/types/scan";

export const classification = (code: ClassificationCode) => ({ code, label: CLASSIFICATION_LABEL[code] });

export const NOT_EXPLOITABLE_TODAY =
  "An exposed public key is not a broken key. Deriving a private key from a public key would take a fault-tolerant quantum computer running Shor's algorithm at a scale that has not been publicly demonstrated. This classification describes what an attacker with such a machine could start from, not a present-day vulnerability.";

export const NO_PQ_CLAIM =
  "QuantDash found no verifiable post-quantum signature scheme protecting this address, so it makes no post-quantum protection claim.";

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function fromHex(hex: string): Uint8Array {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/** Integer base units -> trimmed decimal string, without floating point. */
export function formatUnits(value: bigint, decimals: number): string {
  const neg = value < 0n;
  const abs = neg ? -value : value;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const frac = (abs % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  return `${neg ? "-" : ""}${whole}${frac ? `.${frac}` : ""}`;
}
