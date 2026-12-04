import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { Radar } from "@/components/radar/Radar";
import { NetworkTag } from "@/components/ui/NetworkTag";
import { HARDWARE, READINESS, REVIEWED_ON, TIMELINE, type SourceLink } from "@/lib/intelligence/milestones";

export const metadata: Metadata = {
  title: "QRadar",
  description: "Sourced intelligence on quantum computing, post-quantum cryptography and blockchain quantum readiness.",
};

function Src({ s }: { s: SourceLink }) {
  return (
    <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[12px] text-accent-hi underline-offset-4 hover:underline">
      {s.label}
      <ExternalLink size={11} aria-hidden="true" />
    </a>
  );
}

const KIND = { estimate: "Resource estimate", standard: "Standard", hardware: "Hardware", protocol: "Protocol" } as const;

export default function Page() {
  return (
    <div className="wrap py-10 md:py-14">
      <p className="caption">Quantum intelligence</p>
      <h1 className="mt-3 text-[30px] font-medium leading-tight tracking-tight">QRadar</h1>
      <p className="mt-3 max-w-[68ch] text-[15px] text-muted">
        Developments in quantum computing and post-quantum cryptography that bear on cryptocurrency. The feed is retrieved live from named sources and every item links to the original.
      </p>

      <div className="mt-8">
        <Radar />
      </div>

      <section className="mt-16 border-t border-line pt-10" aria-labelledby="readiness">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="readiness" className="text-[20px] font-medium tracking-tight">Blockchain readiness profiles</h2>
          <p className="font-mono text-[11px] text-dim">curated from the linked sources, reviewed {REVIEWED_ON}</p>
        </div>
        <p className="mt-2 max-w-[70ch] text-[14px] text-muted">Documented milestones and their stated status. These are not scores, and a proposal or testnet is not a deployed protection.</p>
        <div className="mt-6 grid gap-px overflow-hidden rounded-md border border-line bg-line lg:grid-cols-3">
          {READINESS.map((p) => (
            <div key={p.network} className="bg-bg p-5">
              <NetworkTag network={p.network} />
              <p className="caption mt-5">On mainnet today</p>
              <p className="mt-1.5 text-[13px] leading-relaxed">{p.mainnet}</p>
              <ol className="mt-5 space-y-4 border-t border-line pt-4">
                {p.entries.map((e) => (
                  <li key={e.title}>
                    <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="font-mono text-[12px] text-muted">{e.date}</span>
                      <span className="rounded-xs border border-line-strong px-1.5 py-px text-[11px] text-muted">{e.status}</span>
                    </p>
                    <p className="mt-1 text-[14px]">{e.title}</p>
                    <p className="mt-1 text-[13px] leading-relaxed text-muted">{e.detail}</p>
                    <p className="mt-1.5"><Src s={e.source} /></p>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16 border-t border-line pt-10" aria-labelledby="hardware">
        <h2 id="hardware" className="text-[20px] font-medium tracking-tight">Quantum hardware milestones</h2>
        <p className="mt-2 max-w-[70ch] text-[14px] text-muted">
          Physical qubits are the noisy devices on a chip. Logical qubits are error-corrected qubits built from many physical ones, and they are what algorithms such as Shor&apos;s need. The two numbers are not comparable.
        </p>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-line-strong">
                {["Date", "System", "Physical qubits", "Logical qubits", "What was shown", "Source"].map((h) => <th key={h} scope="col" className="caption py-2 pr-4 font-normal">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {HARDWARE.map((h) => (
                <tr key={h.system} className="border-b border-line align-top">
                  <td className="py-3 pr-4 font-mono text-[12px] text-muted">{h.date}</td>
                  <td className="py-3 pr-4">{h.system}<span className="block text-[12px] text-muted">{h.organisation}</span></td>
                  <td className="py-3 pr-4 font-mono">{h.physical}</td>
                  <td className="py-3 pr-4 font-mono">{h.logical}</td>
                  <td className="max-w-[320px] py-3 pr-4 text-muted">{h.note}</td>
                  <td className="py-3"><Src s={h.source} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12px] text-dim">A selection of peer-reviewed or vendor-announced results through 2024, reviewed {REVIEWED_ON}. Newer announcements appear in the feed above.</p>
      </section>

      <section className="mt-16 border-t border-line pt-10" aria-labelledby="timeline">
        <h2 id="timeline" className="text-[20px] font-medium tracking-tight">Research timeline</h2>
        <ol className="mt-6 max-w-[820px]">
          {TIMELINE.map((t) => (
            <li key={t.title} className="grid grid-cols-[72px_1fr] gap-x-5 border-l border-line-strong pb-6 pl-5 last:pb-0">
              <span className="relative font-mono text-[12px] leading-[22px] text-muted">
                <span className="absolute -left-[24px] top-[8px] h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
                {t.date}
              </span>
              <div>
                <p className="text-[14.5px]">{t.title} <span className="ml-1.5 rounded-xs border border-line px-1.5 py-px align-middle text-[11px] text-dim">{KIND[t.kind]}</span></p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">{t.detail}</p>
                <p className="mt-1"><Src s={t.source} /></p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
