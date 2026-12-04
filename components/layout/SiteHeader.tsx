"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X as Close } from "lucide-react";
import { Wordmark } from "./Wordmark";
import { StatusIndicator } from "./StatusIndicator";

export const PRODUCT_NAV = [
  { href: "/scan", label: "QScan" },
  { href: "/break", label: "QBreak" },
  { href: "/vault", label: "QVault" },
  { href: "/radar", label: "QRadar" },
  { href: "/docs", label: "Documentation" },
];

export function SiteHeader({ xUrl }: { xUrl: string | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => pathname.startsWith(href);
  const platform = ["/scan", "/break", "/vault", "/radar"].some((p) => pathname.startsWith(p));

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur-md">
      <div className={`wrap grid h-16 grid-cols-[auto_1fr_auto] items-center gap-6 ${platform ? "wrap-wide" : ""}`}>
        <Link href="/" aria-label="QuantDash home" className="text-fg" onClick={() => setOpen(false)}>
          <Wordmark />
        </Link>

        <nav aria-label="Primary" className="hidden h-full items-stretch justify-center gap-1 md:flex">
          {PRODUCT_NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active(n.href) ? "page" : undefined}
              className={`group relative flex items-center whitespace-nowrap px-2.5 text-[13.5px] lg:px-3.5 ${active(n.href) ? "text-fg" : "text-muted hover:text-fg"}`}
            >
              {n.label}
              <span className={`absolute inset-x-3.5 -bottom-px h-px origin-left bg-fg transition-transform duration-200 ${active(n.href) ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100 group-hover:bg-line-strong"}`} />
            </Link>
          ))}
        </nav>
        <span className="md:hidden" />

        <div className="flex items-center gap-2">
          <StatusIndicator />
          {xUrl && (
            <a href={xUrl} target="_blank" rel="noopener noreferrer" aria-label="QuantDash on X" className="hidden h-9 w-9 items-center justify-center rounded-sm text-[15px] font-medium text-muted hover:bg-raised hover:text-fg sm:flex">
              X
            </a>
          )}
          <Link href="/scan" className="btn-primary hidden h-9 items-center whitespace-nowrap rounded-sm px-3.5 text-[13px] sm:inline-flex md:hidden lg:inline-flex">
            Open Platform
          </Link>
          <button
            type="button"
            className="flex h-9 w-9 items-center justify-center rounded-sm border border-line text-muted hover:text-fg md:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <Close size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" aria-label="Primary" className="border-t border-line bg-bg md:hidden">
          <ul className="wrap py-3">
            {PRODUCT_NAV.map((n, i) => (
              <li key={n.href} className="q-enter" style={{ ["--delay" as string]: `${i * 30}ms` }}>
                <Link
                  href={n.href}
                  onClick={() => setOpen(false)}
                  aria-current={active(n.href) ? "page" : undefined}
                  className={`flex h-12 items-center justify-between border-b border-line text-[16px] ${active(n.href) ? "text-fg" : "text-muted"}`}
                >
                  {n.label}
                  {active(n.href) && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
                </Link>
              </li>
            ))}
            {xUrl && (
              <li>
                <a href={xUrl} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center border-b border-line text-[16px] text-muted">
                  X
                </a>
              </li>
            )}
            <li className="pt-4">
              <Link href="/scan" onClick={() => setOpen(false)} className="btn-primary flex h-11 items-center justify-center rounded-sm text-[14px]">
                Open Platform
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
