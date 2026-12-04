export type Network = "bitcoin" | "ethereum" | "solana";

export type ClassificationCode =
  | "exposed"
  | "not_observed"
  | "pq_verified"
  | "insufficient_data"
  | "not_applicable";

export const CLASSIFICATION_LABEL: Record<ClassificationCode, string> = {
  exposed: "Public Key Exposed",
  not_observed: "Public Key Not Observed",
  pq_verified: "Post-Quantum Protection Verified",
  insufficient_data: "Insufficient Data",
  not_applicable: "Not Applicable",
};

export const NETWORK_LABEL: Record<Network, string> = {
  bitcoin: "Bitcoin",
  ethereum: "Ethereum",
  solana: "Solana",
};

export interface EvidenceItem {
  label: string;
  value: string;
  /** Render the value in monospace (hashes, keys, counts). */
  mono?: boolean;
  href?: string;
  /** True when QuantDash re-derived this value itself (e.g. hashed a revealed key back to the address). */
  verified?: boolean;
}

export interface TxItem {
  id: string;
  /** Unix seconds; null when unconfirmed or not reported by the source. */
  timestamp: number | null;
  direction: "in" | "out" | "self" | "unknown";
  /** Decimal amount in the native asset, or null when the source does not report it. */
  amount: string | null;
  href: string;
  failed?: boolean;
  pending?: boolean;
}

/** Where the public key sits relative to what is published on-chain. */
export type KeyState =
  | "revealed" // published by a spend or signature
  | "hashed" // only a hash of the key is on-chain
  | "is_address" // the address itself is, or directly encodes, the key
  | "no_key" // account is not controlled by a single key pair
  | "unknown";

export interface ScanHistory {
  /** Total transactions according to the source, when it reports one. */
  totalCount: number | null;
  fetchedCount: number;
  /** True only when every transaction for the address was retrieved. */
  complete: boolean;
  items: TxItem[];
  note: string;
}

export interface ScanResult {
  address: string;
  network: Network;
  addressType: { code: string; label: string; description: string };
  balance: { amount: string; symbol: string } | null;
  algorithm: { name: string; detail: string };
  keyState: KeyState;
  classification: { code: ClassificationCode; label: string };
  /** One-sentence reason for the classification. */
  summary: string;
  evidence: EvidenceItem[];
  /** Paragraphs of technical explanation. */
  explanation: string[];
  limitations: string[];
  history: ScanHistory;
  sources: { name: string; url: string }[];
  scannedAt: string;
  cached: boolean;
}

export type ScanErrorCode =
  | "invalid_address"
  | "network_mismatch"
  | "rate_limited"
  | "upstream_unavailable"
  | "upstream_rate_limited"
  | "upstream_timeout"
  | "internal";

export type ScanResponse =
  | { ok: true; result: ScanResult }
  | { ok: false; error: { code: ScanErrorCode; message: string; provider?: string } };

export interface ServiceHealth {
  id: string;
  label: string;
  ok: boolean;
  latencyMs: number | null;
  detail?: string;
}

export interface HealthResponse {
  status: "operational" | "degraded" | "down";
  services: ServiceHealth[];
  checkedAt: string;
}
