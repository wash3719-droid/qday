"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TxItem } from "@/types/scan";

interface Bucket { key: string; in: number; out: number; other: number }

/** Buckets the retrieved transactions by day or month (UTC). Only real, timestamped items are drawn. */
export function bucketize(items: TxItem[]): { buckets: Bucket[]; unit: "day" | "month"; undated: number } {
  const dated = items.filter((i) => i.timestamp !== null) as (TxItem & { timestamp: number })[];
  const undated = items.length - dated.length;
  if (!dated.length) return { buckets: [], unit: "day", undated };
  const ts = dated.map((d) => d.timestamp);
  const span = Math.max(...ts) - Math.min(...ts);
  const unit = span > 75 * 86400 ? "month" : "day";
  const keyOf = (t: number) => new Date(t * 1000).toISOString().slice(0, unit === "month" ? 7 : 10);
  const map = new Map<string, Bucket>();
  for (const d of dated) {
    const key = keyOf(d.timestamp);
    const b = map.get(key) ?? { key, in: 0, out: 0, other: 0 };
    if (d.direction === "in") b.in += 1;
    else if (d.direction === "out") b.out += 1;
    else b.other += 1;
    map.set(key, b);
  }
  return { buckets: [...map.values()].sort((a, b) => a.key.localeCompare(b.key)), unit, undated };
}

const SERIES = [
  { key: "in", label: "Incoming", color: "#2f6bff" },
  { key: "out", label: "Outgoing", color: "#c99a45" },
  { key: "other", label: "Other / direction not reported", color: "#5b5f69" },
] as const;

export function ActivityChart({ items }: { items: TxItem[] }) {
  const { buckets, unit, undated } = bucketize(items);
  if (!buckets.length) {
    return <p className="py-8 text-[13px] text-muted">No timestamped transactions were retrieved, so there is nothing to chart.</p>;
  }
  const used = SERIES.filter((s) => buckets.some((b) => b[s.key] > 0));
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1">
        {used.map((s) => (
          <span key={s.key} className="flex items-center gap-2 text-[12px] text-muted">
            <span className="h-2 w-2" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
        <span className="ml-auto font-mono text-[11px] text-dim">transactions per {unit}, UTC</span>
      </div>
      <div className="h-44" role="img" aria-label={`Bar chart of ${items.length - undated} retrieved transactions per ${unit}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={buckets} margin={{ top: 4, right: 28, bottom: 0, left: -18 }} barCategoryGap={buckets.length > 20 ? 1 : "20%"}>
            <CartesianGrid stroke="#1d2026" vertical={false} />
            <XAxis dataKey="key" tick={{ fill: "#858994", fontSize: 11, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={{ stroke: "#2b3038" }} minTickGap={28} />
            <YAxis allowDecimals={false} tick={{ fill: "#858994", fontSize: 11, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} width={48} />
            <Tooltip
              cursor={{ fill: "rgba(255,255,255,0.04)" }}
              contentStyle={{ background: "#101216", border: "1px solid #2b3038", borderRadius: 3, fontSize: 12, color: "#f5f5f5" }}
              labelStyle={{ fontFamily: "var(--font-mono)", color: "#858994", marginBottom: 4 }}
              itemStyle={{ color: "#f5f5f5", padding: 0 }}
            />
            {used.map((s) => (
              <Bar key={s.key} dataKey={s.key} name={s.label} stackId="a" fill={s.color} maxBarSize={28} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {undated > 0 && <p className="mt-2 text-[12px] text-dim">{undated} unconfirmed or undated transaction{undated === 1 ? " is" : "s are"} not charted.</p>}
    </div>
  );
}
