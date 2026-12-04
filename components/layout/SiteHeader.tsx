"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Wordmark } from "./Wordmark";
import { StatusIndicator } from "./StatusIndicator";

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/scan", label: "QScan" },
  { href: "/break", label: "QBreak" },
  { href: "/vault", label: "QVault" },
  { href: "/radar", label: "QRadar" },
  { href: "/docs", label: "Documentation" },
];

export function SiteHeader({ xUrl }: { xUrl: string | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/92 backdrop-blur-sm">
      <div className="wrap flex h-14 items-center gap-6">
        <Link href="/" aria-label="QDAY home" className="shrink-0 text-fg" onClick={() => setOpen(false)}>
          <Wordmark />
        </Link>
        <nav aria-label="Primary" className="hidden h-full items-stretch gap-1 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active(n.href) ? "page" : undefined}
              className={`relative flex items-center px-3 text-[13px] ${active(n.href) ? "text-fg" : "text-muted hover:text-fg"}`}
            >
              {n.label}
              {active(n.href) && <span className="absolute inset-x-3 -bottom-px h-px bg-accent" />}
            </Link>
          ))}
          {xUrl && (
            <a href={xUrl} target="_blank" rel="noopener noreferrer" className="flex items-center px-3 text-[13px] text-muted hover:text-fg">
              X / Twitter
            </a>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <StatusIndicator />
          <button
            type="button"
            className="flex h-8 w-8 items-center justify-center rounded-sm border border-line text-muted hover:text-fg md:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label="Primary" className="border-t border-line bg-bg md:hidden">
          <ul className="wrap py-2">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  onClick={() => setOpen(false)}
                  aria-current={active(n.href) ? "page" : undefined}
                  className={`flex h-11 items-center border-l-2 pl-3 text-[15px] ${active(n.href) ? "border-accent text-fg" : "border-transparent text-muted"}`}
                >
                  {n.label}
                </Link>
              </li>
            ))}
            {xUrl && (
              <li>
                <a href={xUrl} target="_blank" rel="noopener noreferrer" className="flex h-11 items-center border-l-2 border-transparent pl-3 text-[15px] text-muted">
                  X / Twitter
                </a>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}
