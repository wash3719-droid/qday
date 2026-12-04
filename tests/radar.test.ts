import { describe, expect, it } from "vitest";
import { canonicalUrl, categorise, dedupe, loadRadar, parseAtom, parseDiscourse, parseRss } from "@/lib/intelligence/feed";
import type { RadarItem } from "@/types/radar";

const item = (title: string, url: string, publishedAt: string): RadarItem => ({ id: url, title, url, publishedAt, sourceId: "s", sourceName: "S", categories: [] });

describe("feed parsing", () => {
  it("parses RSS with dates, entities and bylines; drops items without a date or link", () => {
    const xml = `<rss><channel>
      <item><title>NIST &amp; partners: post-quantum update</title><link>https://example.org/a?utm_source=x</link><pubDate>Tue, 03 Mar 2026 15:00:00 GMT</pubDate><dc:creator>Jane Roe</dc:creator></item>
      <item><title>No date</title><link>https://example.org/b</link></item>
      <item><title>No link</title><pubDate>Tue, 03 Mar 2026 15:00:00 GMT</pubDate></item>
    </channel></rss>`;
    const items = parseRss(xml);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ title: "NIST & partners: post-quantum update", publishedAt: "2026-03-03T15:00:00.000Z", byline: "Jane Roe" });
  });
  it("parses Atom, using the alternate link and the first line of the title", () => {
    const xml = `<feed xmlns="http://www.w3.org/2005/Atom"><entry>
      <id>http://arxiv.org/abs/2601.00001v2</id><title>Resource estimates for
        elliptic curves</title><published>2026-01-02T10:00:00Z</published><updated>2026-01-05T10:00:00Z</updated>
      <link href="http://arxiv.org/pdf/2601.00001v2" rel="related" type="application/pdf"/><link href="http://arxiv.org/abs/2601.00001v2" rel="alternate" type="text/html"/>
      <author><name>A. One</name></author><author><name>B. Two</name></author></entry></feed>`;
    const [it0] = parseAtom(xml);
    expect(it0.url).toBe("http://arxiv.org/abs/2601.00001v2");
    expect(it0.publishedAt).toBe("2026-01-02T10:00:00.000Z");
    expect(it0.byline).toBe("A. One, B. Two");
  });
  it("parses Discourse search results", () => {
    const json = JSON.stringify({ topics: [{ id: 7, title: "Quantum migration", slug: "quantum-migration", created_at: "2026-02-01T00:00:00Z" }] });
    expect(parseDiscourse(json, "https://forum.example")[0].url).toBe("https://forum.example/t/quantum-migration/7");
  });
});

describe("categories and duplicates", () => {
  it("adds categories from the title", () => {
    expect(categorise("Bitcoin BIP-360 adds a post-quantum output type", ["industry"]).sort()).toEqual(["bitcoin", "industry", "pqc"]);
    expect(categorise("A 100-logical-qubit processor", ["research"])).toContain("hardware");
  });
  it("canonicalises URLs and removes duplicates by URL and by title", () => {
    expect(canonicalUrl("https://www.Example.org/a/?utm_source=x#frag")).toBe("example.org/a");
    expect(canonicalUrl("http://arxiv.org/abs/2601.00001v2")).toBe(canonicalUrl("http://arxiv.org/abs/2601.00001v1"));
    const { items, removed } = dedupe([
      item("Quantum processor reaches a new milestone today", "https://a.org/x", "2026-03-03T00:00:00Z"),
      item("Different headline entirely about something", "https://www.a.org/x/?utm_medium=rss", "2026-03-02T00:00:00Z"),
      item("Quantum Processor Reaches a New Milestone Today!", "https://b.org/y", "2026-03-01T00:00:00Z"),
      item("Unrelated", "https://c.org/z", "2026-02-01T00:00:00Z"),
    ]);
    expect(removed).toBe(2);
    expect(items.map((i) => i.url)).toEqual(["https://a.org/x", "https://c.org/z"]);
  });
});

(process.env.LIVE === "1" ? describe : describe.skip)("live radar", () => {
  it("retrieves real items with links, dates and source status", async () => {
    const r = await loadRadar();
    console.log(r.sources.map((s) => `${s.state.padEnd(5)} ${String(s.itemCount).padStart(3)}  ${s.name}${s.error ? "  <- " + s.error : ""}`).join("\n"));
    console.log(r.items.slice(0, 8).map((i) => `${i.publishedAt.slice(0, 10)} [${i.sourceName}] ${i.title.slice(0, 80)} {${i.categories.join(",")}}`).join("\n"), "\nduplicates removed:", r.duplicatesRemoved, "total:", r.items.length);
    expect(r.items.length).toBeGreaterThan(20);
    for (const i of r.items) {
      expect(i.url).toMatch(/^https?:\/\//);
      expect(Number.isNaN(Date.parse(i.publishedAt))).toBe(false);
    }
    const sorted = [...r.items].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    expect(r.items.map((i) => i.id)).toEqual(sorted.map((i) => i.id));
    const again = await loadRadar();
    expect(again.sources.find((s) => s.state === "ok")?.fetchedAt).toBe(r.sources.find((s) => s.state === "ok")?.fetchedAt);
  }, 60_000);
});
