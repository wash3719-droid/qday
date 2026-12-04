import { fetchJson } from "@/lib/http";

export interface ExplorerTx {
  hash: `0x${string}`;
  from: string;
  to: string | null;
  valueWei: string;
  timestamp: number | null;
  failed: boolean;
}
export interface ExplorerHistory {
  provider: { name: string; url: string };
  recent: ExplorerTx[];
  /** One transaction sent by the address, if the explorer returned any. */
  outgoing: ExplorerTx | null;
  totalCount: number | null;
}

const WINDOW = 50;
const same = (a: string | null | undefined, b: string) => !!a && a.toLowerCase() === b.toLowerCase();

interface BlockscoutTx { hash: `0x${string}`; from: { hash: string }; to: { hash: string } | null; value: string; timestamp: string | null; status: string | null; result?: string }

async function blockscout(address: string, needOutgoing: boolean): Promise<ExplorerHistory> {
  const base = (process.env.BLOCKSCOUT_API_URL?.trim() || "https://eth.blockscout.com").replace(/\/$/, "");
  const name = "Blockscout";
  const map = (t: BlockscoutTx): ExplorerTx => ({
    hash: t.hash,
    from: t.from.hash,
    to: t.to?.hash ?? null,
    valueWei: t.value,
    timestamp: t.timestamp ? Math.floor(Date.parse(t.timestamp) / 1000) : null,
    failed: t.status === "error",
  });
  const [page, counters] = await Promise.all([
    fetchJson<{ items: BlockscoutTx[] }>(name, `${base}/api/v2/addresses/${address}/transactions`),
    fetchJson<{ transactions_count?: string }>(name, `${base}/api/v2/addresses/${address}/counters`).catch(() => null),
  ]);
  const recent = page.items.slice(0, WINDOW).map(map);
  let outgoing = recent.find((t) => same(t.from, address)) ?? null;
  if (!outgoing && needOutgoing) {
    const sent = await fetchJson<{ items: BlockscoutTx[] }>(name, `${base}/api/v2/addresses/${address}/transactions?filter=from`).catch(() => null);
    outgoing = sent?.items[0] ? map(sent.items[0]) : null;
  }
  const total = counters?.transactions_count ? Number(counters.transactions_count) : null;
  return { provider: { name, url: `${base}/address/${address}` }, recent, outgoing, totalCount: Number.isFinite(total) ? total : null };
}

interface EtherscanTx { hash: `0x${string}`; from: string; to: string; value: string; timeStamp: string; isError: string }

async function etherscan(address: string, key: string): Promise<ExplorerHistory> {
  const name = "Etherscan";
  const url = `https://api.etherscan.io/v2/api?chainid=1&module=account&action=txlist&address=${address}&startblock=0&endblock=99999999&page=1&offset=${WINDOW}&sort=desc&apikey=${encodeURIComponent(key)}`;
  const body = await fetchJson<{ status: string; message: string; result: EtherscanTx[] | string }>(name, url);
  if (!Array.isArray(body.result)) {
    // status "0" with a string result is an error (bad key, rate limit); "No transactions found" returns an empty array.
    throw new Error(`Etherscan: ${typeof body.result === "string" ? body.result : body.message}`);
  }
  const recent = body.result.map((t): ExplorerTx => ({
    hash: t.hash,
    from: t.from,
    to: t.to || null,
    valueWei: t.value,
    timestamp: Number(t.timeStamp) || null,
    failed: t.isError === "1",
  }));
  return {
    provider: { name, url: `https://etherscan.io/address/${address}` },
    recent,
    outgoing: recent.find((t) => same(t.from, address)) ?? null,
    totalCount: recent.length < WINDOW ? recent.length : null,
  };
}

/** Etherscan when a key is configured, otherwise the keyless Blockscout API. */
export function fetchEthereumHistory(address: string, needOutgoing: boolean): Promise<ExplorerHistory> {
  const key = process.env.ETHERSCAN_API_KEY?.trim();
  return key ? etherscan(address, key) : blockscout(address, needOutgoing);
}
