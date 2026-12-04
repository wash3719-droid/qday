import { loadRadar } from "@/lib/intelligence/feed";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const limit = rateLimit(`radar:${clientKey(request)}`, 30, 60_000);
  if (!limit.allowed) {
    return Response.json({ error: "rate_limited", retryAfterSec: limit.retryAfterSec }, { status: 429, headers: { "retry-after": String(limit.retryAfterSec) } });
  }
  try {
    return Response.json(await loadRadar(), { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("[radar] unexpected error", err instanceof Error ? err.message : err);
    return Response.json({ error: "internal" }, { status: 500 });
  }
}
