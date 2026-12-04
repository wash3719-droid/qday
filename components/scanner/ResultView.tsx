"use client";

import { useState } from "react";
import { Check, ChevronDown, Copy, ExternalLink, FileText, ImageDown, Share2, ShieldCheck } from "lucide-react";
import { ActivityChart } from "@/components/charts/ActivityChart";
import { NetworkTag } from "@/components/ui/NetworkTag";
import { amount, middle, utc } from "@/lib/format";
import { downloadBlob, safeName } from "@/lib/download";
import { reportText } from "@/lib/report/text";
import type { ClassificationCode, ScanResult } from "@/types/scan";
import { KeyPathDiagram } from "./KeyPathDiagram";

const TONE: Record<ClassificationCode, { text: string; bar: string }> = {
  exposed: { text: "text-warn", bar: "bg-warn" },
  not_observed: { text: "text-ok", bar: "bg-ok" },
  pq_verified: { text: "text-accent-hi", bar: "bg-accent" },
  insufficient_data: { text: "text-muted", bar: "bg-dim" },
  not_applicable: { text: "text-muted", bar: "bg-dim" },
};

const KEY_STATUS: Record<ScanResult["keyState"], string> = {
  revealed: "Published on-chain by a signature or spend",
  is_address: "Published: the address carries the key",
  hashed: "Not published: only its hash is on-chain",
  no_key: "No key pair controls this address",
  unknown: "Undetermined from the retrieved data",
};

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-t border-line pt-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-medium">{title}</h2>
        {aside && <div className="text-[12px] text-muted">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-0.5 border-b border-line py-2.5 last:border-b-0 sm:grid-cols-[168px_1fr] sm:gap-4">
      <dt className="text-[13px] text-muted">{k}</dt>
      <dd className="min-w-0 text-[13px]">{children}</dd>
    </div>
  );
}

function Disclosure({ title, defaultOpen, children }: { title: string; defaultOpen?: boolean; children: React.ReactNode }) {
  return (
    <details open={defaultOpen} className="group border-b border-line">
      <summary className="flex items-center justify-between py-3.5 text-[14px] hover:text-accent-hi">
        {title}
        <ChevronDown size={16} className="text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="prose-q max-w-[72ch] pb-5 text-[14px] leading-relaxed text-muted">{children}</div>
    </details>
  );
}

const BTN = "btn-ghost inline-flex h-9 items-center gap-2 rounded-sm px-3 text-[13px] disabled:cursor-wait disabled:opacity-60";

const DIR_LABEL = { in: "In", out: "Out", self: "Self", unknown: "—" } as const;

export function ResultView({ result: r }: { result: ScanResult }) {
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "png" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const fileBase = `quantdash-qscan-${r.network}-${safeName(r.address).slice(0, 16)}`;

  async function exportAs(kind: "pdf" | "png") {
    setExporting(kind);
    setExportError(null);
    try {
      const blob = kind === "pdf" ? await (await import("@/lib/report/pdf")).reportPdf(r) : await (await import("@/lib/report/png")).reportPng(r);
      downloadBlob(blob, `${fileBase}.${kind}`);
    } catch (err) {
      setExportError(`The ${kind.toUpperCase()} could not be created: ${(err as Error).message}`);
    } finally {
      setExporting(null);
    }
  }

  function shareOnX() {
    const url = new URL("/scan", window.location.origin);
    url.searchParams.set("address", r.address);
    url.searchParams.set("network", r.network);
    const text = `QuantDash QScan: ${r.classification.label} for this ${r.network === "bitcoin" ? "Bitcoin" : r.network === "ethereum" ? "Ethereum" : "Solana"} address. Exposure is not present-day exploitability.`;
    const intent = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url.toString())}`;
    window.open(intent, "_blank", "noopener,noreferrer");
  }
  const tone = TONE[r.classification.code];
  const rows = showAll ? r.history.items : r.history.items.slice(0, 10);
  const hasAmounts = r.history.items.some((i) => i.amount !== null);
  const hasDirection = r.history.items.some((i) => i.direction !== "unknown");

  async function copy() {
    try {
      await navigator.clipboard.writeText(reportText(r));
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
    setTimeout(() => setCopied(null), 2500);
  }

  return (
    <article aria-label="Scan result" className="grid gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-8">
      <header className="relative overflow-hidden rounded-lg border border-line bg-panel">
        <span className={`absolute inset-y-0 left-0 w-[3px] ${tone.bar}`} aria-hidden="true" />
        <div className="p-5 pl-6 md:p-7 md:pl-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="caption">Exposure classification</p>
              <p className={`title mt-3 text-[30px] md:text-[40px] ${tone.text}`}>{r.classification.label}</p>
            </div>
          </div>
          {exportError && <p role="alert" className="mt-3 text-[13px] text-bad">{exportError}</p>}
          <p className="mt-3 max-w-[70ch] text-[15px] leading-relaxed text-fg">{r.summary}</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-4">
            <NetworkTag network={r.network} />
            <span className="min-w-0 break-all font-mono text-[13px] text-fg">{r.address}</span>
          </div>
          <div className="mt-5 border-t border-line pt-4">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Export this report">
              <button type="button" onClick={() => exportAs("pdf")} disabled={exporting !== null} className={BTN}>
                <FileText size={14} aria-hidden="true" />
                {exporting === "pdf" ? "Building PDF" : "Download PDF"}
              </button>
              <button type="button" onClick={() => exportAs("png")} disabled={exporting !== null} className={BTN}>
                <ImageDown size={14} aria-hidden="true" />
                {exporting === "png" ? "Building PNG" : "Download PNG"}
              </button>
              <button type="button" onClick={copy} className={BTN}>
                {copied === "ok" ? <Check size={14} className="text-ok" aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                <span aria-live="polite">{copied === "ok" ? "Copied" : copied === "fail" ? "Copy blocked by browser" : "Copy results"}</span>
              </button>
              <button type="button" onClick={shareOnX} className={BTN}>
                <Share2 size={14} aria-hidden="true" />
                Share on X
              </button>
            </div>
          </div>
        </div>
      </header>

        <Section title="Account">
          <dl>
            <Row k="Address type">
              {r.addressType.label}
              <span className="mt-0.5 block text-[12px] text-muted">{r.addressType.description}</span>
            </Row>
            <Row k="Native balance">
              {r.balance ? <span className="font-mono">{amount(r.balance.amount, 9)} {r.balance.symbol}</span> : "Not reported"}
            </Row>
            <Row k="Signature algorithm">
              {r.algorithm.name}
              <span className="mt-0.5 block text-[12px] text-muted">{r.algorithm.detail}</span>
            </Row>
            <Row k="Public key status">{KEY_STATUS[r.keyState]}</Row>
            <Row k="Transaction history">{r.history.note}</Row>
            <Row k="Data source">
              <ul className="space-y-1">
                {r.sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-accent-hi underline-offset-4 hover:underline">
                      {s.name}
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </Row>
            <Row k="Last updated">
              <span className="font-mono">{utc(r.scannedAt)}</span>
              {r.cached && <span className="ml-2 text-[12px] text-muted">served from a 60-second cache</span>}
            </Row>
          </dl>
        </Section>

      <Section title="Supporting evidence" aside="Values retrieved or derived during this scan">
        <dl>
          {r.evidence.map((e) => (
            <Row key={e.label} k={e.label}>
              <span className={`break-all ${e.mono ? "font-mono text-[12.5px]" : ""}`}>
                {e.href ? (
                  <a href={e.href} target="_blank" rel="noopener noreferrer" className="text-accent-hi underline-offset-4 hover:underline">{e.value}</a>
                ) : e.value}
              </span>
              {e.verified && (
                <span className="mt-1 flex items-center gap-1.5 text-[12px] text-ok">
                  <ShieldCheck size={13} aria-hidden="true" />
                  Checked by QuantDash against the address
                </span>
              )}
            </Row>
          ))}
        </dl>
      </Section>

      <Section title="Transaction activity" aside={r.history.complete ? "Complete history" : "Partial history"}>
        {r.history.items.length === 0 ? (
          <p className="text-[13px] text-muted">{r.history.note}</p>
        ) : (
          <>
            <ActivityChart items={r.history.items} />
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[340px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line-strong">
                    <th scope="col" className="caption py-2 pr-4 font-normal">Time</th>
                    {hasDirection && <th scope="col" className="caption py-2 pr-4 font-normal">Direction</th>}
                    {hasAmounts && <th scope="col" className="caption py-2 pr-4 text-right font-normal">Amount</th>}
                    <th scope="col" className="caption py-2 font-normal">Transaction</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => (
                    <tr key={t.id} className="border-b border-line">
                      <td className="whitespace-nowrap py-2 pr-4 font-mono text-[12px] text-muted">{t.pending ? "Unconfirmed" : utc(t.timestamp)}</td>
                      {hasDirection && (
                        <td className={`py-2 pr-4 ${t.direction === "out" ? "text-warn" : t.direction === "in" ? "text-fg" : "text-muted"}`}>{DIR_LABEL[t.direction]}</td>
                      )}
                      {hasAmounts && <td className="whitespace-nowrap py-2 pr-4 text-right font-mono text-[12px]">{t.amount !== null ? `${amount(t.amount, 8)} ${r.balance?.symbol ?? ""}` : "—"}</td>}
                      <td className="py-2 font-mono text-[12px]">
                        <a href={t.href} target="_blank" rel="noopener noreferrer" className="text-accent-hi underline-offset-4 hover:underline">{middle(t.id)}</a>
                        {t.failed && <span className="ml-2 font-sans text-bad">failed</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {r.history.items.length > 10 && (
              <button type="button" onClick={() => setShowAll((s) => !s)} className="mt-3 text-[13px] text-accent-hi underline-offset-4 hover:underline">
                {showAll ? "Show the first 10" : `Show all ${r.history.items.length} retrieved`}
              </button>
            )}
          </>
        )}
      </Section>

      </div>

      <aside aria-label="Technical explanation" className="min-w-0 space-y-8">
        <Section title="Key path">
          <KeyPathDiagram result={r} />
        </Section>
      <section className="border-t border-line">
        <Disclosure title="Why this classification was assigned" defaultOpen>
          {r.explanation.map((p) => <p key={p}>{p}</p>)}
        </Disclosure>
        <Disclosure title={`Limits of this scan (${r.limitations.length})`} defaultOpen={r.limitations.length > 0 && r.classification.code !== "exposed"}>
          {r.limitations.length ? (
            <ul className="space-y-2.5">
              {r.limitations.map((l) => (
                <li key={l} className="flex gap-3"><span className="mt-[11px] h-px w-3 shrink-0 bg-line-strong" />{l}</li>
              ))}
            </ul>
          ) : (
            <p>No scan-specific limitations were recorded. The general limitations in the documentation still apply.</p>
          )}
        </Disclosure>
        <Disclosure title="How QScan classifies addresses">
          <p>QScan reads public chain data and reports one of five classifications. It assigns a classification only when retrieved data supports it, and it does not produce numerical risk scores.</p>
          <p><strong className="font-medium text-fg">Public Key Exposed</strong> means the key is on-chain or encoded in the address. <strong className="font-medium text-fg">Public Key Not Observed</strong> means QuantDash found no publication of the key in the data it checked. <strong className="font-medium text-fg">Insufficient Data</strong> and <strong className="font-medium text-fg">Not Applicable</strong> are used when the data cannot settle the question or the address has no key. <strong className="font-medium text-fg">Post-Quantum Protection Verified</strong> is reserved for addresses with verifiable post-quantum signatures; QScan does not currently assign it on any supported network.</p>
        </Disclosure>
      </section>
      </aside>
    </article>
  );
}
