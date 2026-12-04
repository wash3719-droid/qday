import type { Network } from "@/types/scan";

const TICKER: Record<Network, string> = { bitcoin: "BTC", ethereum: "ETH", solana: "SOL" };
const NAME: Record<Network, string> = { bitcoin: "Bitcoin", ethereum: "Ethereum", solana: "Solana" };

/**
 * Monochrome network identifier. Uses a ticker monogram, not a redrawn brand logo.
 * To show official marks, add licensed SVGs under public/networks/ and render them here.
 */
export function NetworkTag({ network, showName = true }: { network: Network; showName?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="flex h-6 items-center rounded-xs border border-line-strong px-1.5 font-mono text-[10.5px] font-medium tracking-[0.12em] text-fg">
        {TICKER[network]}
      </span>
      {showName && <span className="text-[13.5px] text-muted">{NAME[network]}</span>}
    </span>
  );
}
