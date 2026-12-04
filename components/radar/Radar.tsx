"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ExternalLink, RefreshCw, Search } from "lucide-react";
import { utc } from "@/lib/format";
import { CATEGORY_LABEL, type RadarCategory, type RadarResponse } from "@/types/radar";

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ok"; data: RadarResponse };
const CATEGORIES = Object.keys(CATEGORY_LABEL) as RadarCategory[];
const PAGE = 30;

async function fetchRadar(signal?: AbortSignal): Promise<State | null> {
  try {
    const res = await fetch("/api/radar", { cache: "no-store", signal });
    if (res.status === 429) throw new Error("Too many requests. Wait a minute and refresh.");
    if (!res.ok) throw new Error(`The intelligence service returned HTTP ${res.status}.`);
    return { kind: "ok", data: (await res.json()) as RadarResponse };
  } catch (err) {
    if ((err as Error).name === "AbortError") return null;
    return { kind: "error", message: (err as Error).message || "The intelligence service could not be reached." };
  }
}

const chip = (on: boolean) =>
  `rounded-sm border px-2.5 py-1 text-[12px] ${on ? "border-accent/70 bg-accent/15 text-fg" : "border-line-strong text-muted hover:text-fg"}`;

export function Radar() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<RadarCategory | "all">("all");
  const [source, setSource] = useState<string>("all");
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchRadar(ctrl.signal).then((next) => next && setState(next));
    return () => ctrl.abort();
  }, []);

  const load = async () => {
    const next = await fetchRadar();
    if (next) setState(next);
  };

  const data = state.kind === "ok" ? state.data : null;
  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.items.filter(
      (i) =>
        (category === "all" || i.categories.includes(category)) &&
        (source === "all" || i.sourceId === source) &&
        (!q || i.title.toLowerCase().includes(q) || i.sourceName.toLowerCase().includes(q) || (i.byline ?? "").toLowerCase().includes(q)),
    );
  }, [data, query, category, source]);

  if (state.kind === "loading") {
    return (
      <div className="rounded-md border border-line bg-panel p-6" aria-busy="true">
        <p className="text-[14px]">Retrieving sources</p>
        <div className="mt-4 h-px overflow-hidden bg-line"><div className="q-sweep h-px w-1/4 bg-accent" /></div>
        <p className="mt-4 text-[12px] text-dim">Eleven feeds are requested by the QuantDash server. The first load can take up to ten seconds.</p>
      </div>
    );
  }
  if (state.kind === "error" || !data) {
    return (
      <div role="alert" className="rounded-md border border-bad/40 bg-panel p-6">
        <p className="flex items-center gap-2.5 text-[15px] font-medium"><AlertTriangle size={16} className="text-bad" aria-hidden="true" />The feed could not be loaded</p>
        <p className="mt-2 text-[14px] text-muted">{state.kind === "error" ? state.message : ""} No items are shown, because none were retrieved.</p>
        <button type="button" onClick={() => { setState({ kind: "loading" }); load(); }} className="mt-4 h-9 rounded-sm border border-line-strong px-3 text-[13px] hover:bg-raised">Try again</button>
      </div>
    );
  }

  const problems = data.sources.filter((s) => s.state !== "ok");
  const counts = new Map<RadarCategory, number>();
  for (const i of data.items) for (const c of i.categories) counts.set(c, (counts.get(c) ?? 0) + 1);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
      <section aria-label="Latest intelligence">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-muted">
            Last refreshed <span className="font-mono text-fg">{utc(data.refreshedAt)}</span>. Sources are cached for 20 minutes.
          </p>
          <button type="button" disabled={refreshing} onClick={async () => { setRefreshing(true); await load(); setRefreshing(false); }} className="inline-flex h-8 items-center gap-2 rounded-sm border border-line-strong px-3 text-[12px] hover:bg-raised disabled:opacity-50">
            <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
            {refreshing ? "Refreshing" : "Refresh"}
          </button>
        </div>

        {problems.length > 0 && (
          <div role="status" className="mt-4 rounded-sm border border-warn/40 bg-warn/5 px-4 py-3 text-[13px]">
            <p className="flex items-center gap-2 font-medium"><AlertTriangle size={14} className="text-warn" aria-hidden="true" />{problems.length} source{problems.length === 1 ? " is" : "s are"} not current</p>
            <ul className="mt-1.5 space-y-0.5 text-muted">
              {problems.map((s) => (
                <li key={s.id}>
                  {s.name}: {s.state === "stale" ? `showing data fetched ${utc(s.fetchedAt)} (refresh failed: ${s.error})` : `unavailable (${s.error})`}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-5 space-y-3 border-y border-line py-4">
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-dim" aria-hidden="true" />
            <label htmlFor="radar-q" className="sr-only">Search titles, sources and authors</label>
            <input id="radar-q" type="search" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }} placeholder="Search titles, sources and authors"
              className="h-10 w-full rounded-sm border border-line-strong bg-panel pl-9 pr-3 text-[14px] placeholder:text-dim focus:border-accent focus:outline-none" />
          </div>
          <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-1.5">
            <button type="button" aria-pressed={category === "all"} className={chip(category === "all")} onClick={() => { setCategory("all"); setShown(PAGE); }}>All categories</button>
            {CATEGORIES.map((c) => (
              <button key={c} type="button" aria-pressed={category === c} className={chip(category === c)} onClick={() => { setCategory(c); setShown(PAGE); }}>
                {CATEGORY_LABEL[c]} <span className="font-mono text-dim">{counts.get(c) ?? 0}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="radar-src" className="text-[12px] text-muted">Source</label>
            <select id="radar-src" value={source} onChange={(e) => { setSource(e.target.value); setShown(PAGE); }} className="h-8 rounded-sm border border-line-strong bg-panel px-2 text-[13px] focus:border-accent focus:outline-none">
              <option value="all">All sources</option>
              {data.sources.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.itemCount})</option>)}
            </select>
            <span className="ml-auto font-mono text-[12px] text-dim">{filtered.length} of {data.items.length} items</span>
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="py-10 text-[14px] text-muted">
            {data.items.length === 0 ? "No items were retrieved from any source." : "No retrieved items match these filters. Clear the search or choose another category."}
          </p>
        ) : (
          <ol>
            {filtered.slice(0, shown).map((i) => (
              <li key={i.id} className="grid gap-x-5 gap-y-1 border-b border-line py-3.5 sm:grid-cols-[92px_1fr]">
                <time dateTime={i.publishedAt} className="font-mono text-[12px] leading-[22px] text-muted" title={utc(i.publishedAt)}>{i.publishedAt.slice(0, 10)}</time>
                <div className="min-w-0">
                  <a href={i.url} target="_blank" rel="noopener noreferrer" className="group text-[14.5px] leading-snug text-fg hover:text-accent-hi">
                    {i.title}
                    <ExternalLink size={12} className="ml-1.5 inline -translate-y-px text-dim group-hover:text-accent-hi" aria-hidden="true" />
                  </a>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-muted">
                    <span className="text-fg/80">{i.sourceName}</span>
                    {i.byline && <span className="text-dim">{i.byline}</span>}
                    {i.categories.map((c) => <span key={c} className="rounded-xs border border-line px-1.5 py-px text-[11px] text-dim">{CATEGORY_LABEL[c]}</span>)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
        {filtered.length > shown && (
          <button type="button" onClick={() => setShown((s) => s + PAGE)} className="mt-4 h-9 rounded-sm border border-line-strong px-3 text-[13px] hover:bg-raised">
            Show {Math.min(PAGE, filtered.length - shown)} more
          </button>
        )}
        {data.duplicatesRemoved > 0 && <p className="mt-4 text-[12px] text-dim">{data.duplicatesRemoved} duplicate item{data.duplicatesRemoved === 1 ? " was" : "s were"} removed.</p>}
      </section>

      <aside aria-label="Sources" className="self-start rounded-md border border-line">
        <p className="caption border-b border-line px-4 py-3">Source status</p>
        <ul>
          {data.sources.map((s) => (
            <li key={s.id} className="border-b border-line px-4 py-3 last:border-b-0">
              <div className="flex items-center justify-between gap-3">
                <a href={s.homepage} target="_blank" rel="noopener noreferrer" className="text-[13px] hover:text-accent-hi">{s.name}</a>
                <span className={`flex items-center gap-1.5 font-mono text-[11px] ${s.state === "ok" ? "text-muted" : s.state === "stale" ? "text-warn" : "text-bad"}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${s.state === "ok" ? "bg-ok" : s.state === "stale" ? "bg-warn" : "bg-bad"}`} />
                  {s.state === "ok" ? `${s.itemCount} items` : s.state === "stale" ? "stale" : "unavailable"}
                </span>
              </div>
              <p className="mt-1 text-[12px] leading-snug text-dim">{s.scope}</p>
              {s.error && <p className="mt-1 text-[12px] text-muted">{s.error}{s.fetchedAt ? `. Data from ${utc(s.fetchedAt)}.` : "."}</p>}
              {s.state === "ok" && s.itemCount === 0 && <p className="mt-1 text-[12px] text-muted">Reachable, but nothing in its current feed matches.</p>}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
