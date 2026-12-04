import { z } from "zod";
import { UpstreamError } from "@/lib/http";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { scanAddress } from "@/lib/scan";
import type { ScanErrorCode, ScanResponse } from "@/types/scan";

const Query = z.object({
  address: z.string().trim().min(1).max(100),
  network: z.enum(["bitcoin", "ethereum", "solana"]).optional(),
});

const LIMIT = Number(process.env.SCAN_RATE_LIMIT_PER_MINUTE) || 20;

function json(body: ScanResponse, status: number, headers: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
}
const fail = (code: ScanErrorCode, message: string, status: number, provider?: string, headers?: Record<string, string>) =>
  json({ ok: false, error: { code, message, provider } }, status, headers);

export async function GET(request: Request) {
  const limit = rateLimit(`scan:${clientKey(request)}`, LIMIT, 60_000);
  if (!limit.allowed) {
    return fail("rate_limited", `Too many scans. Try again in ${limit.retryAfterSec} seconds.`, 429, undefined, { "retry-after": String(limit.retryAfterSec) });
  }

  const params = new URL(request.url).searchParams;
  const query = Query.safeParse({ address: params.get("address") ?? "", network: params.get("network") || undefined });
  if (!query.success) return fail("invalid_address", "Enter a Bitcoin, Ethereum or Solana address to scan.", 400);

  try {
    const outcome = await scanAddress(query.data.address, query.data.network);
    if (!outcome.ok) return fail(outcome.code, outcome.message, 400);
    return json({ ok: true, result: outcome.result }, 200);
  } catch (err) {
    if (err instanceof UpstreamError) {
      if (err.kind === "timeout") return fail("upstream_timeout", `${err.message} No result is shown because the data could not be retrieved. Try again shortly.`, 504, err.provider);
      if (err.kind === "rate_limited") return fail("upstream_rate_limited", `${err.message} No result is shown. Wait a minute and scan again.`, 503, err.provider);
      return fail("upstream_unavailable", `${err.message} No result is shown because the data could not be retrieved.`, 502, err.provider);
    }
    console.error("[scan] unexpected error", err instanceof Error ? err.message : err);
    return fail("internal", "The scan failed unexpectedly. No result is shown.", 500);
  }
}
