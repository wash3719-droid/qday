import { TtlCache } from "@/lib/cache/ttl";
import { parseAddress, type ParsedAddress } from "@/lib/validation/address";
import { analyzeBitcoin } from "@/lib/blockchain/bitcoin/analyze";
import { fetchBitcoinAddress } from "@/lib/blockchain/bitcoin/esplora";
import { analyzeEthereum, fetchEthereumFacts } from "@/lib/blockchain/ethereum/analyze";
import { analyzeSolana, fetchSolanaFacts } from "@/lib/blockchain/solana/analyze";
import type { Network, ScanResult } from "@/types/scan";

export const SCAN_CACHE_TTL_MS = 60_000;
const cache = new TtlCache<ScanResult>(SCAN_CACHE_TTL_MS);

/** Server-side stages, reported as each one completes. */
export type ScanStage = "retrieve" | "analyze" | "evaluate" | "report";
export type StageFn = (stage: ScanStage) => void;

async function run(parsed: ParsedAddress, done: StageFn): Promise<Omit<ScanResult, "scannedAt" | "cached">> {
  let result: Omit<ScanResult, "scannedAt" | "cached">;
  switch (parsed.network) {
    case "bitcoin": {
      const { provider, info, txs } = await fetchBitcoinAddress(parsed.address);
      done("retrieve");
      result = analyzeBitcoin(parsed, info, txs, provider);
      break;
    }
    case "ethereum": {
      // Retrieval ends when account state and history are in; key recovery is the cryptographic analysis.
      const facts = await fetchEthereumFacts(parsed, () => done("retrieve"));
      result = analyzeEthereum(parsed, facts);
      break;
    }
    case "solana": {
      const facts = await fetchSolanaFacts(parsed);
      done("retrieve");
      result = analyzeSolana(parsed, facts);
      break;
    }
  }
  // Key extraction/recovery and the classification are both complete once the analyzer returns.
  done("analyze");
  done("evaluate");
  return result;
}

export type ScanOutcome =
  | { ok: true; result: ScanResult }
  | { ok: false; code: "invalid_address" | "network_mismatch"; message: string };

/** Validate, fetch live chain data and classify. Upstream failures throw UpstreamError. */
export async function scanAddress(raw: string, hint?: Network, onStage: StageFn = () => {}): Promise<ScanOutcome> {
  const res = parseAddress(raw, hint);
  if (!res.ok) return res;
  const key = `${res.parsed.network}:${res.parsed.address}`;
  const hit = cache.get(key);
  if (hit) {
    for (const st of ["retrieve", "analyze", "evaluate", "report"] as const) onStage(st);
    return { ok: true, result: { ...hit, cached: true } };
  }
  const result: ScanResult = { ...(await run(res.parsed, onStage)), scannedAt: new Date().toISOString(), cached: false };
  cache.set(key, result);
  onStage("report");
  return { ok: true, result };
}
