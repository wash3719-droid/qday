import { Check, X } from "lucide-react";

export const SCAN_STEPS = [
  { id: "validate", label: "Validating address", where: "browser" },
  { id: "identify", label: "Identifying blockchain", where: "browser" },
  { id: "retrieve", label: "Retrieving account data", where: "server" },
  { id: "analyze", label: "Analyzing cryptographic information", where: "server" },
  { id: "evaluate", label: "Evaluating public-key exposure", where: "server" },
  { id: "report", label: "Preparing the report", where: "server" },
] as const;
export type StepId = (typeof SCAN_STEPS)[number]["id"];

export interface Trace {
  /** Milliseconds from the start of the scan at which each step completed. */
  done: Partial<Record<StepId, number>>;
  failed?: StepId;
  detail?: string;
}

/** Sequential scan steps. Each row completes when the matching real event arrives, never on a timer. */
export function ScanTrace({ trace, compact = false }: { trace: Trace; compact?: boolean }) {
  const firstOpen = SCAN_STEPS.find((s) => trace.done[s.id] === undefined)?.id;
  return (
    <ol className={compact ? "space-y-1.5" : "space-y-0"}>
      {SCAN_STEPS.map((s, i) => {
        const ms = trace.done[s.id];
        const failed = trace.failed === s.id;
        const active = !trace.failed && firstOpen === s.id;
        const state = failed ? "failed" : ms !== undefined ? "done" : active ? "active" : "pending";
        return (
          <li key={s.id} className={`grid grid-cols-[22px_1fr_auto] items-center gap-3 font-mono text-[12.5px] ${compact ? "" : "border-b border-line py-3 last:border-b-0"}`}>
            <span className="flex h-[18px] w-[18px] items-center justify-center" aria-hidden="true">
              {state === "done" ? (
                <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full border border-ok/60 text-ok"><Check size={11} strokeWidth={2.2} /></span>
              ) : state === "failed" ? (
                <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full border border-bad/60 text-bad"><X size={11} strokeWidth={2.2} /></span>
              ) : state === "active" ? (
                <span className="h-[18px] w-[18px] animate-spin rounded-full border border-line-strong border-t-accent" />
              ) : (
                <span className="h-1 w-1 rounded-full bg-line-strong" />
              )}
            </span>
            <span className={state === "pending" ? "text-dim" : state === "failed" ? "text-bad" : state === "active" ? "text-fg" : "text-muted"}>
              <span className="mr-2.5 text-dim">{String(i + 1).padStart(2, "0")}</span>
              {s.label}
              <span className="sr-only">: {state}</span>
            </span>
            <span className="text-[11.5px] text-dim">
              {ms !== undefined ? `${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms` : state === "active" ? s.where : ""}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
