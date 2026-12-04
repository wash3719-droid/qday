"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, FlaskConical, LockKeyhole, Radar, ScanLine } from "lucide-react";

const ITEMS = [
  { href: "/scan", label: "QScan", sub: "Wallet exposure", Icon: ScanLine },
  { href: "/break", label: "QBreak", sub: "Algorithm simulator", Icon: FlaskConical },
  { href: "/vault", label: "QVault", sub: "Encryption", Icon: LockKeyhole },
  { href: "/radar", label: "QRadar", sub: "Intelligence", Icon: Radar },
];

/** Application frame shared by the four tools: persistent sidebar on desktop, tab strip on mobile. */
export function PlatformShell({ label, title, intro, children }: { label: string; title: string; intro: string; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="wrap lg:grid lg:grid-cols-[208px_minmax(0,1fr)] lg:gap-x-10 wrap-wide">
      <aside className="hidden lg:block">
        <nav aria-label="Platform" className="sticky top-16 flex h-[calc(100dvh-4rem)] flex-col border-r border-line py-8 pr-6">
          <p className="caption px-3">Platform</p>
          <ul className="mt-4 space-y-0.5">
            {ITEMS.map(({ href, label: l, sub, Icon }) => {
              const on = pathname.startsWith(href);
              return (
                <li key={href}>
                  <Link href={href} aria-current={on ? "page" : undefined} className={`group flex items-center gap-3 rounded-sm px-3 py-2.5 ${on ? "bg-raised text-fg" : "text-muted hover:bg-panel hover:text-fg"}`}>
                    <Icon size={15} strokeWidth={1.5} className={on ? "text-accent" : "text-dim group-hover:text-muted"} aria-hidden="true" />
                    <span>
                      <span className="block text-[13.5px] leading-tight">{l}</span>
                      <span className="block text-[11.5px] leading-tight text-dim">{sub}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-auto border-t border-line pt-4">
            <Link href="/docs" className="flex items-center gap-3 rounded-sm px-3 py-2 text-[13px] text-muted hover:bg-panel hover:text-fg">
              <BookOpen size={15} strokeWidth={1.5} className="text-dim" aria-hidden="true" />
              Documentation
            </Link>
            <p className="mt-3 px-3 text-[11.5px] leading-relaxed text-dim">Unaudited. Educational and research use.</p>
          </div>
        </nav>
      </aside>

      <div className="min-w-0">
        <nav aria-label="Platform" className="-mx-5 flex gap-1 overflow-x-auto border-b border-line px-5 py-2 md:-mx-10 md:px-10 lg:hidden">
          {ITEMS.map(({ href, label: l, Icon }) => {
            const on = pathname.startsWith(href);
            return (
              <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`flex h-10 shrink-0 items-center gap-2 rounded-sm px-3 text-[13.5px] ${on ? "bg-raised text-fg" : "text-muted"}`}>
                <Icon size={14} strokeWidth={1.5} className={on ? "text-accent" : "text-dim"} aria-hidden="true" />
                {l}
              </Link>
            );
          })}
        </nav>

        <div className="py-8 lg:py-10">
          <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3 border-b border-line pb-7">
            <div>
              <p className="caption">{label}</p>
              <h1 className="title mt-3 text-[30px] md:text-[36px]">{title}</h1>
            </div>
            <p className="max-w-[52ch] text-[14.5px] leading-relaxed text-muted">{intro}</p>
          </header>
          <div className="pt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
