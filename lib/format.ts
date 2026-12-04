export function utc(ts: number | string | null): string {
  if (ts === null) return "Unconfirmed";
  const d = typeof ts === "number" ? new Date(ts * 1000) : new Date(ts);
  return `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

export function middle(s: string, head = 10, tail = 8): string {
  return s.length <= head + tail + 1 ? s : `${s.slice(0, head)}…${s.slice(-tail)}`;
}

/** Group digits in the integer part of a decimal string and cap the fraction for display. */
export function amount(s: string, maxFraction = 8): string {
  const [whole, frac = ""] = s.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const f = frac.slice(0, maxFraction).replace(/0+$/, "");
  return f ? `${grouped}.${f}` : grouped;
}
