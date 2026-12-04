import Link from "next/link";
import { Wordmark } from "./Wordmark";

export const DISCLAIMER =
  "QDAY is an unaudited educational and research platform. Its tools do not guarantee wallet security, predict the arrival of cryptographically relevant quantum computers, or provide financial advice.";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="wrap grid gap-8 py-10 md:grid-cols-[1fr_auto]">
        <div className="max-w-[62ch]">
          <Wordmark className="text-fg" />
          <p className="mt-4 text-[13px] leading-relaxed text-muted">{DISCLAIMER}</p>
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-muted md:flex-col md:items-end">
          <li><Link className="hover:text-fg" href="/scan">QScan</Link></li>
          <li><Link className="hover:text-fg" href="/break">QBreak</Link></li>
          <li><Link className="hover:text-fg" href="/vault">QVault</Link></li>
          <li><Link className="hover:text-fg" href="/radar">QRadar</Link></li>
          <li><Link className="hover:text-fg" href="/docs">Documentation</Link></li>
                    <li><Link className="hover:text-fg" href="/api/health">Service health (JSON)</Link></li>
        </ul>
      </div>
    </footer>
  );
}
