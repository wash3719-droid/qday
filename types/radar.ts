export type RadarCategory =
  | "research"
  | "hardware"
  | "pqc"
  | "blockchain"
  | "bitcoin"
  | "ethereum"
  | "solana"
  | "industry";

export const CATEGORY_LABEL: Record<RadarCategory, string> = {
  research: "Quantum research",
  hardware: "Quantum hardware",
  pqc: "Post-quantum cryptography",
  blockchain: "Blockchain security",
  bitcoin: "Bitcoin readiness",
  ethereum: "Ethereum readiness",
  solana: "Solana readiness",
  industry: "Industry announcements",
};

export interface RadarItem {
  id: string;
  title: string;
  url: string;
  sourceId: string;
  sourceName: string;
  /** ISO 8601, as published by the source. */
  publishedAt: string;
  categories: RadarCategory[];
  /** Author or byline when the feed provides one. */
  byline?: string;
}

export interface RadarSourceStatus {
  id: string;
  name: string;
  homepage: string;
  /** What is taken from this source. */
  scope: string;
  state: "ok" | "stale" | "error";
  itemCount: number;
  /** When the data currently shown for this source was fetched. */
  fetchedAt: string | null;
  error?: string;
}

export interface RadarResponse {
  items: RadarItem[];
  sources: RadarSourceStatus[];
  refreshedAt: string;
  duplicatesRemoved: number;
}
