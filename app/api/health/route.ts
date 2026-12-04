import { checkHealth } from "@/lib/health";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  if (!rateLimit(`health:${clientKey(request)}`, 60, 60_000).allowed) {
    return Response.json({ error: "rate_limited" }, { status: 429 });
  }
  const health = await checkHealth();
  return Response.json(health, { status: health.status === "down" ? 503 : 200, headers: { "cache-control": "no-store" } });
}
