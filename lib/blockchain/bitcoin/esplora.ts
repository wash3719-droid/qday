import { fetchJson, UpstreamError } from "@/lib/http";

export interface EsploraStats {
  funded_txo_count: number;
  funded_txo_sum: number;
  spent_txo_count: number;
  spent_txo_sum: number;
  tx_count: number;
}
export interface EsploraAddress {
  address: string;
  chain_stats: EsploraStats;
  mempool_stats: EsploraStats;
}
export interface EsploraVin {
  txid: string;
  vout: number;
  prevout: { scriptpubkey: string; scriptpubkey_type: string; scriptpubkey_address?: string; value: number } | null;
  scriptsig: string;
  scriptsig_asm: string;
  witness?: string[];
  inner_redeemscript_asm?: string;
  inner_witnessscript_asm?: string;
  is_coinbase: boolean;
}
export interface EsploraTx {
  txid: string;
  vin: EsploraVin[];
  vout: { scriptpubkey_address?: string; value: number }[];
  status: { confirmed: boolean; block_height?: number; block_time?: number };
}

export interface EsploraProvider { name: string; api: string; site: string }

export function esploraProviders(): EsploraProvider[] {
  const custom = process.env.BITCOIN_ESPLORA_URL?.trim().replace(/\/$/, "");
  const defaults: EsploraProvider[] = [
    { name: "mempool.space", api: "https://mempool.space/api", site: "https://mempool.space" },
    { name: "Blockstream Esplora", api: "https://blockstream.info/api", site: "https://blockstream.info" },
  ];
  return custom ? [{ name: "Custom Esplora", api: custom, site: custom.replace(/\/api$/, "") }, ...defaults] : defaults;
}

export const MAX_TXS = 100;
const PAGE = 25;

/** Address stats plus the most recent transactions (up to MAX_TXS), all from a single provider. */
export async function fetchBitcoinAddress(address: string): Promise<{ provider: EsploraProvider; info: EsploraAddress; txs: EsploraTx[] }> {
  let lastErr: unknown;
  for (const provider of esploraProviders()) {
    try {
      const info = await fetchJson<EsploraAddress>(provider.name, `${provider.api}/address/${address}`);
      let txs = await fetchJson<EsploraTx[]>(provider.name, `${provider.api}/address/${address}/txs`);
      let lastPage = txs.filter((t) => t.status.confirmed);
      while (lastPage.length >= PAGE && txs.length < MAX_TXS) {
        const lastTxid = lastPage[lastPage.length - 1].txid;
        lastPage = await fetchJson<EsploraTx[]>(provider.name, `${provider.api}/address/${address}/txs/chain/${lastTxid}`);
        txs = txs.concat(lastPage);
      }
      return { provider, info, txs: txs.slice(0, MAX_TXS) };
    } catch (err) {
      lastErr = err;
      // A client error (e.g. 400) will not improve on another provider.
      if (err instanceof UpstreamError && err.kind === "http" && err.status === 400) break;
    }
  }
  throw lastErr;
}
