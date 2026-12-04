import type { Network } from "@/types/scan";

const TICKER: Record<Network, string> = { bitcoin: "BTC", ethereum: "ETH", solana: "SOL" };
const NAME: Record<Network, string> = { bitcoin: "Bitcoin", ethereum: "Ethereum", solana: "Solana" };

/**
 * Monochrome network identifier. Uses a ticker monogram rather than redrawn brand logos;
 * to use official marks, add SVGs under public/networks/ and swap them in here.
 */
export function NetworkTag({ network, showName = true }: { network: Network; showName?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="flex h-6 items-center rounded-xs border border-line-strong px-1.5 font-mono text-[11px] font-medium tracking-wider text-fg">
        {TICKER[network]}
      </span>
      {showName && <span className="text-[13px] text-muted">{NAME[network]}</span>}
    </span>
  );
}
