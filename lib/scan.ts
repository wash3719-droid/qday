import { TtlCache } from "@/lib/cache/ttl";
import { parseAddress, type ParsedAddress } from "@/lib/validation/address";
import { analyzeBitcoin } from "@/lib/blockchain/bitcoin/analyze";
import { fetchBitcoinAddress } from "@/lib/blockchain/bitcoin/esplora";
import { analyzeEthereum, fetchEthereumFacts } from "@/lib/blockchain/ethereum/analyze";
import { analyzeSolana, fetchSolanaFacts } from "@/lib/blockchain/solana/analyze";
import type { Network, ScanResult } from "@/types/scan";

export const SCAN_CACHE_TTL_MS = 60_000;
const cache = new TtlCache<ScanResult>(SCAN_CACHE_TTL_MS);

async function run(parsed: ParsedAddress): Promise<Omit<ScanResult, "scannedAt" | "cached">> {
  switch (parsed.network) {
    case "bitcoin": {
      const { provider, info, txs } = await fetchBitcoinAddress(parsed.address);
      return analyzeBitcoin(parsed, info, txs, provider);
    }
    case "ethereum":
      return analyzeEthereum(parsed, await fetchEthereumFacts(parsed));
    case "solana":
      return analyzeSolana(parsed, await fetchSolanaFacts(parsed));
  }
}

export type ScanOutcome =
  | { ok: true; result: ScanResult }
  | { ok: false; code: "invalid_address" | "network_mismatch"; message: string };

/** Validate, fetch live chain data and classify. Upstream failures throw UpstreamError. */
export async function scanAddress(raw: string, hint?: Network): Promise<ScanOutcome> {
  const res = parseAddress(raw, hint);
  if (!res.ok) return res;
  const key = `${res.parsed.network}:${res.parsed.address}`;
  const hit = cache.get(key);
  if (hit) return { ok: true, result: { ...hit, cached: true } };
  const result: ScanResult = { ...(await run(res.parsed)), scannedAt: new Date().toISOString(), cached: false };
  cache.set(key, result);
  return { ok: true, result };
}
