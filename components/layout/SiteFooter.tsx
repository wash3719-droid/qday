import Link from "next/link";
import { Wordmark } from "./Wordmark";

export const DISCLAIMER =
  "QuantDash is an unaudited educational and research platform. Its tools do not guarantee wallet security, predict the arrival of cryptographically relevant quantum computers, or provide financial advice.";

const COLS = [
  { t: "Platform", l: [["QScan", "/scan"], ["QBreak", "/break"], ["QVault", "/vault"], ["QRadar", "/radar"]] },
  { t: "Reference", l: [["Documentation", "/docs"], ["Limitations", "/docs#limitations"], ["Privacy", "/docs#privacy"], ["Security disclosures", "/docs#security"]] },
  { t: "System", l: [["Service health (JSON)", "/api/health"]] },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-28 border-t border-line">
      <div className="wrap grid gap-12 py-14 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <Wordmark className="text-fg" />
          <p className="mt-5 max-w-[52ch] text-[13px] leading-relaxed text-muted">{DISCLAIMER}</p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-6 lg:col-start-7">
          {COLS.map((c) => (
            <div key={c.t}>
              <p className="caption">{c.t}</p>
              <ul className="mt-4 space-y-2.5 text-[13.5px]">
                {c.l.map(([label, href]) => (
                  <li key={href}><Link className="text-muted hover:text-fg" href={href}>{label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-line">
        <p className="wrap py-5 font-mono text-[11px] uppercase tracking-wider text-dim">Preparing crypto for the quantum era</p>
      </div>
    </footer>
  );
}
