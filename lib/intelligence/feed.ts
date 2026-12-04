import { XMLParser } from "fast-xml-parser";
import { TtlCache } from "@/lib/cache/ttl";
import type { RadarCategory, RadarItem, RadarResponse, RadarSourceStatus } from "@/types/radar";
import { CATEGORY_RULES, SOURCES, type SourceDef } from "./sources";

export const RADAR_TTL_MS = 20 * 60_000;
const TIMEOUT_MS = 10_000;
const UA = "QuantDash-QRadar/0.1 (quantum intelligence feed reader)";

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", textNodeName: "#text", trimValues: true, processEntities: true, htmlEntities: true });

type Raw = Pick<RadarItem, "title" | "url" | "publishedAt" | "byline">;
const arr = <T,>(v: T | T[] | undefined): T[] => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
const text = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : v && typeof v === "object" && "#text" in v ? String((v as { "#text": unknown })["#text"]) : "");
const clean = (s: string) => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

function iso(v: unknown): string | null {
  const d = new Date(text(v));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function parseRss(xml: string): Raw[] {
  const doc = parser.parse(xml);
  return arr(doc?.rss?.channel?.item).flatMap((it: Record<string, unknown>) => {
    const title = clean(text(it.title));
    const url = text(it.link);
    const publishedAt = iso(it.pubDate ?? it["dc:date"]);
    const byline = clean(text(it["dc:creator"] ?? it.author)) || undefined;
    return title && /^https?:\/\//.test(url) && publishedAt ? [{ title, url, publishedAt, byline }] : [];
  });
}

export function parseAtom(xml: string): Raw[] {
  const doc = parser.parse(xml);
  return arr(doc?.feed?.entry).flatMap((e: Record<string, unknown>) => {
    const links = arr(e.link as Record<string, string> | Record<string, string>[]);
    const link = links.find((l) => l["@_rel"] === "alternate" && (!l["@_type"] || l["@_type"] === "text/html")) ?? links.find((l) => !l["@_rel"] || l["@_rel"] === "alternate") ?? links[0];
    const url = link?.["@_href"] ?? text(e.id);
    // First line only: commit feeds put the whole message in the title.
    const title = clean(text(e.title).split("\n")[0]);
    const publishedAt = iso(e.published ?? e.updated);
    const authors = arr(e.author as { name?: unknown } | { name?: unknown }[]).map((a) => clean(text(a?.name))).filter(Boolean);
    const byline = authors.length ? (authors.length > 3 ? `${authors.slice(0, 3).join(", ")} et al.` : authors.join(", ")) : undefined;
    return title && /^https?:\/\//.test(url) && publishedAt ? [{ title, url, publishedAt, byline }] : [];
  });
}

interface DiscourseSearch { topics?: { id: number; title: string; slug: string; created_at: string; last_posted_at?: string }[] }

export function parseDiscourse(json: string, homepage: string): Raw[] {
  const data = JSON.parse(json) as DiscourseSearch;
  return (data.topics ?? []).flatMap((t) => {
    const publishedAt = iso(t.created_at);
    return t.title && publishedAt ? [{ title: clean(t.title), url: `${homepage}/t/${t.slug}/${t.id}`, publishedAt }] : [];
  });
}

export function categorise(title: string, base: RadarCategory[]): RadarCategory[] {
  const set = new Set<RadarCategory>(base);
  for (const rule of CATEGORY_RULES) if (rule.pattern.test(title)) set.add(rule.category);
  return [...set];
}

export function canonicalUrl(u: string): string {
  try {
    const url = new URL(u);
    for (const k of [...url.searchParams.keys()]) if (/^(utm_|ref$|source$|fbclid|gclid)/i.test(k)) url.searchParams.delete(k);
    url.hash = "";
    // arXiv: treat versions of the same paper as one.
    const path = url.hostname.endsWith("arxiv.org") ? url.pathname.replace(/v\d+$/, "") : url.pathname;
    return `${url.hostname.replace(/^www\./, "")}${path.replace(/\/$/, "")}${url.search}`.toLowerCase();
  } catch {
    return u.toLowerCase();
  }
}

const titleKey = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Drop items that repeat an earlier URL or title. Input must already be sorted newest first. */
export function dedupe(items: RadarItem[]): { items: RadarItem[]; removed: number } {
  const urls = new Set<string>();
  const titles = new Set<string>();
  const out: RadarItem[] = [];
  for (const it of items) {
    const u = canonicalUrl(it.url);
    const t = titleKey(it.title);
    if (urls.has(u) || (t.length > 24 && titles.has(t))) continue;
    urls.add(u);
    titles.add(t);
    out.push(it);
  }
  return { items: out, removed: items.length - out.length };
}

interface Snapshot { items: RadarItem[]; fetchedAt: string }
const fresh = new TtlCache<Snapshot>(RADAR_TTL_MS, 64);
/** Last successful snapshot per source, kept to serve clearly-marked stale data when a refresh fails. */
const lastGood = new Map<string, Snapshot>();

async function fetchSource(src: SourceDef): Promise<Snapshot> {
  const res = await fetch(src.url, {
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "user-agent": UA, accept: src.kind === "discourse-search" ? "application/json" : "application/atom+xml, application/rss+xml, application/xml;q=0.9, */*;q=0.5" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.text();
  const raw = src.kind === "rss" ? parseRss(body) : src.kind === "atom" ? parseAtom(body) : parseDiscourse(body, src.homepage);
  const now = Date.now();
  const items = raw
    .filter((r) => !src.filter || src.filter.test(r.title))
    // A feed should not carry future dates; allow a day for time-zone slack.
    .filter((r) => Date.parse(r.publishedAt) <= now + 86_400_000)
    .slice(0, src.limit)
    .map((r): RadarItem => ({
      ...r,
      id: `${src.id}:${canonicalUrl(r.url)}`,
      sourceId: src.id,
      sourceName: src.name,
      categories: categorise(r.title, src.base),
    }));
  return { items, fetchedAt: new Date().toISOString() };
}

async function loadSource(src: SourceDef): Promise<{ status: RadarSourceStatus; items: RadarItem[] }> {
  const meta = { id: src.id, name: src.name, homepage: src.homepage, scope: src.scope };
  const hit = fresh.get(src.id);
  if (hit) return { status: { ...meta, state: "ok", itemCount: hit.items.length, fetchedAt: hit.fetchedAt }, items: hit.items };
  try {
    const snap = await fetchSource(src);
    fresh.set(src.id, snap);
    lastGood.set(src.id, snap);
    return { status: { ...meta, state: "ok", itemCount: snap.items.length, fetchedAt: snap.fetchedAt }, items: snap.items };
  } catch (err) {
    const name = (err as Error)?.name;
    const error = name === "TimeoutError" || name === "AbortError" ? `No response within ${TIMEOUT_MS / 1000} seconds` : (err as Error)?.message || "Request failed";
    const old = lastGood.get(src.id);
    if (old) return { status: { ...meta, state: "stale", itemCount: old.items.length, fetchedAt: old.fetchedAt, error }, items: old.items };
    return { status: { ...meta, state: "error", itemCount: 0, fetchedAt: null, error }, items: [] };
  }
}

/** Load every source (cached for 20 minutes each), merge, sort newest first and remove duplicates. */
export async function loadRadar(): Promise<RadarResponse> {
  const results = await Promise.all(SOURCES.map(loadSource));
  const merged = results.flatMap((r) => r.items).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const { items, removed } = dedupe(merged);
  return { items, sources: results.map((r) => r.status), refreshedAt: new Date().toISOString(), duplicatesRemoved: removed };
}
