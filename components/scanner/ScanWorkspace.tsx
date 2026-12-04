"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, ChevronDown } from "lucide-react";
import { parseAddress } from "@/lib/validation/address";
import { NETWORK_LABEL, type Network, type ScanResponse, type ScanResult } from "@/types/scan";
import { ResultView } from "./ResultView";
import { ScanForm } from "./ScanForm";
import { ScanTrace, type StepId, type Trace } from "./ScanTrace";

type Settled =
  | { kind: "done"; result: ScanResult }
  | { kind: "error"; title: string; message: string; provider?: string };
interface Run { key: string; trace: Trace; network: Network | null; settled: Settled | null }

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
const SERVER_STEP: Record<string, StepId> = { retrieve: "retrieve", analyze: "analyze", evaluate: "evaluate", report: "report" };

export function ScanWorkspace() {
  const params = useSearchParams();
  const address = params.get("address")?.trim() ?? "";
  const netParam = params.get("network");
  const network = NETWORKS.includes(netParam as Network) ? (netParam as Network) : undefined;
  const nonce = params.get("t") ?? "";
  const requestKey = address ? `${network ?? "auto"}:${address}:${nonce}` : null;
  const [run, setRun] = useState<Run | null>(null);

  useEffect(() => {
    if (!requestKey) return;
    const ctrl = new AbortController();
    const started = performance.now();
    const trace: Trace = { done: {} };
    let net: Network | null = null;
    const publish = (settled: Settled | null = null) => setRun({ key: requestKey, trace: { ...trace, done: { ...trace.done } }, network: net, settled });
    const mark = (id: StepId) => { trace.done[id] = performance.now() - started; };
    const failAt = (title: string, message: string, provider?: string) => {
      trace.failed = (["validate", "identify", "retrieve", "analyze", "evaluate", "report"] as StepId[]).find((s) => trace.done[s] === undefined);
      publish({ kind: "error", title, message, provider });
    };

    Promise.resolve().then(async () => {
      // Steps 1 and 2 run in the browser with the same parser the server uses.
      const parsed = parseAddress(address, network);
      if (!parsed.ok) return failAt(ERROR_TITLE[parsed.code], parsed.message);
      mark("validate");
      net = parsed.parsed.network;
      mark("identify");
      publish();

      const q = new URLSearchParams({ address, stream: "1" });
      if (network) q.set("network", network);
      try {
        const res = await fetch(`/api/scan?${q.toString()}`, { signal: ctrl.signal, cache: "no-store" });
        if (!res.ok || !res.body) {
          const body = (await res.json().catch(() => null)) as ScanResponse | null;
          const err = body && !body.ok ? body.error : null;
          return failAt(ERROR_TITLE[err?.code ?? "internal"], err?.message ?? `The scan service returned HTTP ${res.status}. No result is shown.`, err?.provider);
        }
        // Steps 3 to 6 complete as the server reports them.
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let nl: number;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (!line) continue;
            const msg = JSON.parse(line) as { type: "stage"; stage: string } | { type: "result"; result: ScanResult } | { type: "error"; error: { code: string; message: string; provider?: string } };
            if (msg.type === "stage" && SERVER_STEP[msg.stage]) {
              mark(SERVER_STEP[msg.stage]);
              publish();
            } else if (msg.type === "result") {
              publish({ kind: "done", result: msg.result });
            } else if (msg.type === "error") {
              failAt(ERROR_TITLE[msg.error.code] ?? "The scan failed", msg.error.message, msg.error.provider);
            }
          }
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        failAt("Could not reach QuantDash", "The scan request did not complete. Check your connection and try again. No result is shown.");
      }
    });
    return () => ctrl.abort();
  }, [requestKey, address, network]);

  const current = run && run.key === requestKey ? run : null;
  const settled = current?.settled ?? null;
  const busy = !!requestKey && !settled;
  const trace: Trace = current?.trace ?? { done: {} };
  const total = trace.done.report;

  return (
    <div>
      <ScanForm key={`${address}:${network ?? "auto"}`} initialAddress={address} initialNetwork={network ?? "auto"} busy={busy} />

      <div className="mt-8" aria-live="polite" aria-busy={busy}>
        {!requestKey && <Idle />}

        {busy && (
          <div className="grid gap-x-10 gap-y-6 rounded-lg border border-line bg-panel p-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:p-8">
            <div>
              <p className="caption">Scan in progress</p>
              <p className="title mt-3 text-[24px]">{current?.network ? `Reading ${NETWORK_LABEL[current.network]}` : "Starting"}</p>
              <p className="mt-3 break-all font-mono text-[12.5px] text-muted">{address}</p>
              <div className="mt-6 h-px overflow-hidden bg-line"><div className="q-sweep h-px w-1/4 bg-accent" /></div>
              <p className="mt-4 text-[12.5px] leading-relaxed text-dim">Steps complete when the corresponding work finishes. Most scans take one to five seconds.</p>
            </div>
            <ScanTrace trace={trace} />
          </div>
        )}

        {settled?.kind === "error" && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} role="alert" className="grid gap-x-10 gap-y-6 rounded-lg border border-bad/40 bg-panel p-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:p-8">
            <div>
              <p className="flex items-center gap-2.5 text-[17px]">
                <AlertTriangle size={17} className="text-bad" aria-hidden="true" />
                {settled.title}
              </p>
              <p className="mt-3 max-w-[60ch] text-[14.5px] leading-relaxed text-muted">{settled.message}</p>
              {settled.provider && <p className="mt-4 font-mono text-[12px] text-dim">Source: {settled.provider}</p>}
            </div>
            <ScanTrace trace={trace} />
          </motion.div>
        )}

        {settled?.kind === "done" && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.22, 0.61, 0.36, 1] }}>
            <details className="group mb-6 rounded-md border border-line">
              <summary className="flex items-center justify-between gap-4 px-4 py-2.5 font-mono text-[12px] text-muted hover:text-fg">
                <span className="flex items-center gap-2.5"><span className="h-1.5 w-1.5 rounded-full bg-ok" />6 steps completed{total !== undefined ? ` in ${total < 1000 ? `${Math.round(total)} ms` : `${(total / 1000).toFixed(2)} s`}` : ""}{settled.result.cached ? ", from cache" : ""}</span>
                <ChevronDown size={14} className="transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="border-t border-line px-4 py-1"><ScanTrace trace={trace} /></div>
            </details>
            <ResultView result={settled.result} />
          </motion.div>
        )}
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
    <div>
      <p className="caption">What a scan reads</p>
      <dl className="mt-4 grid border-t border-line md:grid-cols-3 md:divide-x md:divide-line">
        {reads.map((r, i) => (
          <div key={r.n} className={`border-b border-line py-5 md:border-b-0 ${i === 0 ? "md:pr-8" : "md:px-8"}`}>
            <dt className="text-[15px]">{r.n}</dt>
            <dd className="mt-2 text-[13.5px] leading-relaxed text-muted">{r.t}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
