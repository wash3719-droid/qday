import { Frame } from "./Frame";

/**
 * A real QScan result, captured on 4 December 2026 from mempool.space and shown as a fixed snapshot.
 * Balances and counts change; run a scan for current data.
 */
const SNAPSHOT = {
  address: "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh",
  received: 1220,
  spent: 434,
  unspent: 786,
  txs: 1177,
};

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[132px_1fr] gap-4 border-b border-line py-2.5 text-[13px] last:border-b-0 sm:grid-cols-[168px_1fr]">
      <dt className="text-muted">{k}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

export function ScanPreview() {
  const pct = (n: number) => `${(n / SNAPSHOT.received) * 100}%`;
  return (
    <Frame path="quantdash / scan" note="Captured scan, 4 Dec 2026">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="p-5 sm:p-7">
          <p className="caption">Exposure classification</p>
          <p className="title mt-2.5 text-[28px] text-warn sm:text-[34px]">Public Key Exposed</p>
          <p className="mt-3 max-w-[56ch] text-[14px] leading-relaxed text-fg/90">
            This address has spent 434 outputs. Spending publishes the public key in the transaction.
          </p>
          <dl className="mt-6 border-t border-line">
            <Row k="Wallet address"><span className="break-all font-mono text-[12.5px]">{SNAPSHOT.address}</span></Row>
            <Row k="Network">Bitcoin mainnet</Row>
            <Row k="Address type">P2WPKH <span className="text-muted">native SegWit v0</span></Row>
            <Row k="Signature algorithm">ECDSA <span className="text-muted">secp256k1</span></Row>
            <Row k="Public key visibility">Published on-chain by a spend</Row>
            <Row k="Transaction activity">
              <div className="space-y-2 pt-0.5">
                {[["Outputs received", SNAPSHOT.received, "bg-fg/70"], ["Outputs spent", SNAPSHOT.spent, "bg-warn"], ["Unspent at exposed key", SNAPSHOT.unspent, "bg-accent"]].map(([label, n, c]) => (
                  <div key={label as string} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
                    <span className="text-[12px] text-muted">{label}</span>
                    <span className="font-mono text-[12px]">{(n as number).toLocaleString("en-US")}</span>
                    <span className="col-span-2 h-[3px] bg-line"><span className={`block h-full ${c}`} style={{ width: pct(n as number) }} /></span>
                  </div>
                ))}
              </div>
            </Row>
            <Row k="Data source">mempool.space <span className="text-muted">{SNAPSHOT.txs.toLocaleString("en-US")} transactions indexed</span></Row>
          </dl>
        </div>
        <div className="border-t border-line p-5 sm:p-7 lg:border-l lg:border-t-0">
          <p className="caption">Key path</p>
          <ol className="mt-4 space-y-0 text-[12.5px]">
            {[
              ["Private key", "Never published", "text-dim", true],
              ["Public key", "Published", "text-warn", false],
              ["Address", "Public", "text-fg", false],
            ].map(([n, s, c, dashed], i) => (
              <li key={n as string}>
                {i > 0 && <span className="ml-4 block h-5 w-px bg-line-strong" aria-hidden="true" />}
                <div className={`flex items-center justify-between gap-3 rounded-sm border px-3 py-2.5 ${dashed ? "border-dashed border-line-strong" : i === 1 ? "border-warn/50" : "border-line-strong"}`}>
                  <span>{n}</span>
                  <span className={`font-mono text-[10.5px] uppercase tracking-wider ${c}`}>{s}</span>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-5 border-l border-line-strong pl-3 text-[12px] leading-relaxed text-muted">
            Exposure describes what a future quantum computer could start from. It is not a present-day vulnerability.
          </p>
        </div>
      </div>
    </Frame>
  );
}
