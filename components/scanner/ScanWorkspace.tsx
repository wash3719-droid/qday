"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { NETWORK_LABEL, type Network, type ScanResponse, type ScanResult } from "@/types/scan";
import { ResultView } from "./ResultView";
import { ScanForm } from "./ScanForm";

type Settled =
  | { kind: "done"; result: ScanResult }
  | { kind: "error"; title: string; message: string; provider?: string };
type State = { kind: "idle" } | { kind: "loading"; address: string } | Settled;

const NETWORKS: Network[] = ["bitcoin", "ethereum", "solana"];

const ERROR_TITLE: Record<string, string> = {
  invalid_address: "That address is not valid",
  network_mismatch: "Address and network do not match",
  rate_limited: "Too many scans",
  upstream_unavailable: "A data source is unavailable",
  upstream_rate_limited: "A data source is rate limiting requests",
  upstream_timeout: "A data source timed out",
  internal: "The scan failed",
};

export function ScanWorkspace() {
  const params = useSearchParams();
  const address = params.get("address")?.trim() ?? "";
  const netParam = params.get("network");
  const network = NETWORKS.includes(netParam as Network) ? (netParam as Network) : undefined;
  const nonce = params.get("t") ?? "";
  const requestKey = address ? `${network ?? "auto"}:${address}:${nonce}` : null;
  const [settled, setSettled] = useState<{ key: string; state: Settled } | null>(null);

  useEffect(() => {
    if (!requestKey) return;
    const ctrl = new AbortController();
    const q = new URLSearchParams({ address });
    if (network) q.set("network", network);
    fetch(`/api/scan?${q.toString()}`, { signal: ctrl.signal, cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json()) as ScanResponse;
        setSettled({
          key: requestKey,
          state: body.ok
            ? { kind: "done", result: body.result }
            : { kind: "error", title: ERROR_TITLE[body.error.code] ?? "The scan failed", message: body.error.message, provider: body.error.provider },
        });
      })
      .catch((err) => {
        if ((err as Error).name === "AbortError") return;
        setSettled({
          key: requestKey,
          state: { kind: "error", title: "Could not reach QDAY", message: "The scan request did not complete. Check your connection and try again. No result is shown." },
        });
      });
    return () => ctrl.abort();
  }, [requestKey, address, network]);

  const state: State = !requestKey ? { kind: "idle" } : settled?.key === requestKey ? settled.state : { kind: "loading", address };

  return (
    <div>
      <ScanForm key={`${address}:${network ?? "auto"}`} initialAddress={address} initialNetwork={network ?? "auto"} busy={state.kind === "loading"} />

      <div className="mt-10" aria-live="polite" aria-busy={state.kind === "loading"}>
        {state.kind === "idle" && <Idle />}

        {state.kind === "loading" && (
          <div className="rounded-md border border-line bg-panel p-6">
            <p className="text-[14px]">Requesting live data{network ? ` from ${NETWORK_LABEL[network]} sources` : ""}</p>
            <p className="mt-1 break-all font-mono text-[12px] text-muted">{state.address}</p>
            <div className="mt-5 h-px overflow-hidden bg-line">
              <div className="q-sweep h-px w-1/4 bg-accent" />
            </div>
            <p className="mt-4 text-[12px] text-dim">Reading account state and recent transactions. This usually takes one to five seconds.</p>
          </div>
        )}

        {state.kind === "error" && (
          <div role="alert" className="rounded-md border border-bad/40 bg-panel p-6">
            <p className="flex items-center gap-2.5 text-[15px] font-medium">
              <AlertTriangle size={16} className="text-bad" aria-hidden="true" />
              {state.title}
            </p>
            <p className="mt-2 max-w-[68ch] text-[14px] text-muted">{state.message}</p>
            {state.provider && <p className="mt-3 font-mono text-[12px] text-dim">Source: {state.provider}</p>}
          </div>
        )}

        {state.kind === "done" && <ResultView result={state.result} />}
      </div>
    </div>
  );
}

function Idle() {
  const reads = [
    { n: "Bitcoin", t: "Address and script type, received and spent output counts, and any public key revealed by a spend." },
    { n: "Ethereum", t: "Account type, balance and nonce from an RPC node, then the public key recovered from a real signature." },
    { n: "Solana", t: "Account owner, executable flag and an Ed25519 curve check to separate wallets from program accounts." },
  ];
  return (
    <div className="grid gap-px overflow-hidden rounded-md border border-line bg-line md:grid-cols-3">
      {reads.map((r) => (
        <div key={r.n} className="bg-bg p-5">
          <p className="text-[14px] font-medium">{r.n}</p>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">{r.t}</p>
        </div>
      ))}
    </div>
  );
}
