"use client";

import { useEffect, useRef, useState } from "react";
import type { HealthResponse } from "@/types/scan";

type State = { kind: "checking" } | { kind: "ok"; data: HealthResponse } | { kind: "unreachable" };

const TONE = { operational: "bg-ok", degraded: "bg-warn", down: "bg-bad" } as const;
const TEXT = { operational: "Data sources operational", degraded: "Some data sources degraded", down: "Data sources unavailable" } as const;

/** Reflects the live result of /api/health, which probes the upstream data sources. */
export function StatusIndicator() {
  const [state, setState] = useState<State>({ kind: "checking" });
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/health", { cache: "no-store" });
        const data = (await res.json()) as HealthResponse;
        if (alive && Array.isArray(data.services)) setState({ kind: "ok", data });
        else if (alive) setState({ kind: "unreachable" });
      } catch {
        if (alive) setState({ kind: "unreachable" });
      }
    };
    load();
    const id = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const dot = state.kind === "ok" ? TONE[state.data.status] : state.kind === "checking" ? "bg-dim" : "bg-bad";
  const label = state.kind === "ok" ? TEXT[state.data.status] : state.kind === "checking" ? "Checking data sources" : "Status check failed";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`System status: ${label}`}
        className="flex h-9 items-center gap-2 rounded-sm px-2.5 font-mono text-[11px] uppercase tracking-wider text-muted hover:bg-raised hover:text-fg"
      >
        <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
        <span className="hidden lg:inline">{state.kind === "ok" ? (state.data.status === "operational" ? "Operational" : state.data.status === "degraded" ? "Degraded" : "Down") : state.kind === "checking" ? "Checking" : "Unknown"}</span>
      </button>
      {open && (
        <div role="dialog" aria-label="System status" className="q-enter absolute right-0 top-11 z-40 w-72 rounded-md border border-line-strong bg-panel p-4 shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
          <p className="text-[13px] font-medium">{label}</p>
          {state.kind === "ok" ? (
            <>
              <ul className="mt-3 space-y-2">
                {state.data.services.map((s) => (
                  <li key={s.id} className="flex items-center justify-between text-[13px]">
                    <span className="flex items-center gap-2">
                      <span className={`h-1.5 w-1.5 rounded-full ${s.ok ? "bg-ok" : "bg-bad"}`} />
                      {s.label}
                    </span>
                    <span className="font-mono text-[12px] text-muted">{s.ok ? `${s.latencyMs} ms` : "unreachable"}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 border-t border-line pt-3 font-mono text-[11px] text-dim">
                Probed {state.data.checkedAt.slice(11, 19)} UTC from the QuantDash server
              </p>
            </>
          ) : (
            <p className="mt-2 text-[13px] text-muted">
              {state.kind === "checking" ? "Probing Bitcoin, Ethereum and Solana data sources." : "The health endpoint did not respond. Scans may fail."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
