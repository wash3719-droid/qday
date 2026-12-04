import { TtlCache } from "@/lib/cache/ttl";
import { fetchJson, jsonRpc } from "@/lib/http";
import { esploraProviders } from "@/lib/blockchain/bitcoin/esplora";
import { ethereumRpcUrls } from "@/lib/blockchain/ethereum/analyze";
import { solanaRpc } from "@/lib/blockchain/solana/analyze";
import type { HealthResponse, ServiceHealth } from "@/types/scan";

const cache = new TtlCache<HealthResponse>(30_000, 1);
const TIMEOUT = 5000;

async function probe(id: string, label: string, fn: () => Promise<unknown>): Promise<ServiceHealth> {
  const start = Date.now();
  try {
    await fn();
    return { id, label, ok: true, latencyMs: Date.now() - start };
  } catch (err) {
    return { id, label, ok: false, latencyMs: null, detail: (err as Error).message };
  }
}

async function firstOk(urls: string[], fn: (u: string) => Promise<unknown>) {
  let last: unknown;
  for (const u of urls) {
    try { return await fn(u); } catch (e) { last = e; }
  }
  throw last;
}

/** Live reachability of the upstream data sources QScan depends on. Cached for 30 seconds. */
export async function checkHealth(): Promise<HealthResponse> {
  const hit = cache.get("h");
  if (hit) return hit;
  const sol = solanaRpc();
  const services = await Promise.all([
    probe("bitcoin", "Bitcoin data", () => firstOk(esploraProviders().map((p) => p.api), (u) => fetchJson("Bitcoin data", `${u}/blocks/tip/height`, {}, TIMEOUT))),
    probe("ethereum", "Ethereum RPC", () => firstOk(ethereumRpcUrls(), (u) => jsonRpc("Ethereum RPC", u, "eth_blockNumber", [], TIMEOUT))),
    probe("solana", "Solana RPC", () => jsonRpc("Solana RPC", sol.url, "getSlot", [], TIMEOUT)),
  ]);
  const up = services.filter((s) => s.ok).length;
  const res: HealthResponse = {
    status: up === services.length ? "operational" : up === 0 ? "down" : "degraded",
    services,
    checkedAt: new Date().toISOString(),
  };
  cache.set("h", res);
  return res;
}
