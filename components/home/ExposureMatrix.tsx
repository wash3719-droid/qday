const ROWS = [
  { net: "BTC", type: "P2PKH, P2WPKH", rest: "hash", after: "key" },
  { net: "BTC", type: "P2SH, P2WSH", rest: "hash", after: "script and its keys" },
  { net: "BTC", type: "P2TR (Taproot)", rest: "key", after: "key" },
  { net: "ETH", type: "Externally owned account", rest: "hash", after: "key, recoverable from the signature" },
  { net: "SOL", type: "Wallet (system account)", rest: "key", after: "key" },
] as const;

function Cell({ v }: { v: string }) {
  const isKey = v !== "hash";
  return (
    <span className="flex items-start gap-2">
      <span className={`mt-[7px] h-1.5 w-1.5 shrink-0 ${isKey ? "bg-warn" : "border border-ok"}`} aria-hidden="true" />
      <span className={isKey ? "text-fg" : "text-muted"}>{isKey ? `Public ${v}` : "Hash only"}</span>
    </span>
  );
}

/** What each address type publishes before and after it first signs. This is the model QScan applies. */
export function ExposureMatrix() {
  return (
    <figure className="rounded-md border border-line bg-panel">
      <figcaption className="flex items-baseline justify-between gap-4 border-b border-line px-5 py-3.5">
        <span className="text-[13px] font-medium">What each address type publishes</span>
        <span className="font-mono text-[11px] text-dim">the model QScan applies</span>
      </figcaption>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[440px] border-collapse text-left text-[13px]">
          <thead>
            <tr>
              <th scope="col" className="caption px-5 py-2.5 font-normal">Address type</th>
              <th scope="col" className="caption px-3 py-2.5 font-normal">Holding funds</th>
              <th scope="col" className="caption px-5 py-2.5 font-normal">After first spend</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.type} className="border-t border-line align-top">
                <th scope="row" className="px-5 py-3 font-normal">
                  <span className="mr-2.5 font-mono text-[11px] text-dim">{r.net}</span>
                  {r.type}
                </th>
                <td className="px-3 py-3"><Cell v={r.rest} /></td>
                <td className="px-5 py-3"><Cell v={r.after} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-line px-5 py-3.5 text-[12px] leading-relaxed text-muted">
        Shor&apos;s algorithm needs a public key to work from. Whether one is on-chain depends on the address type and on whether the address has signed, which is what a scan checks.
      </p>
    </figure>
  );
}
