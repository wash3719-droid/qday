import { ExternalLink } from "lucide-react";
import { READINESS, REVIEWED_ON, TIMELINE } from "@/lib/intelligence/milestones";
import { Frame } from "./Frame";

const KIND = { estimate: "Estimate", standard: "Standard", hardware: "Hardware", protocol: "Protocol" } as const;

/** Research-terminal view of the curated, sourced milestones that also appear on QRadar. */
export function RadarPreview() {
  const rows = [...TIMELINE].reverse().slice(0, 7);
  return (
    <Frame path="quantdash / radar" note={`Curated milestones, reviewed ${REVIEWED_ON}`}>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_300px]">
        <ol>
          {rows.map((t) => (
            <li key={t.title} className="grid grid-cols-[68px_1fr] gap-x-4 border-b border-line px-5 py-3.5 last:border-b-0 sm:grid-cols-[76px_84px_1fr_auto] sm:items-baseline sm:px-6">
              <time className="font-mono text-[12px] text-muted">{t.date}</time>
              <span className="hidden font-mono text-[10.5px] uppercase tracking-[0.08em] text-dim sm:block">{KIND[t.kind]}</span>
              <span className="text-[14px] leading-snug">{t.title}</span>
              <a href={t.source.url} target="_blank" rel="noopener noreferrer" className="col-start-2 mt-1 inline-flex items-center gap-1 text-[12px] text-muted hover:text-accent sm:col-start-auto sm:mt-0">
                {t.source.label}
                <ExternalLink size={10.5} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ol>
        <div className="border-t border-line lg:border-l lg:border-t-0">
          <p className="caption border-b border-line px-5 py-3 sm:px-6">Readiness, latest documented status</p>
          <ul>
            {READINESS.map((p) => {
              const last = p.entries[p.entries.length - 1];
              return (
                <li key={p.network} className="border-b border-line px-5 py-4 last:border-b-0 sm:px-6">
                  <p className="flex items-center justify-between gap-3">
                    <span className="text-[14px]">{p.name}</span>
                    <span className="rounded-xs border border-line-strong px-1.5 py-px font-mono text-[10.5px] uppercase tracking-wider text-muted">{last.status}</span>
                  </p>
                  <p className="mt-1.5 text-[12.5px] leading-snug text-muted">{last.title}</p>
                  <p className="mt-1 font-mono text-[11px] text-dim">{last.date}, {last.source.label}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </Frame>
  );
}
