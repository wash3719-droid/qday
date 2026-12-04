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

  if (params.get("stream") === "1") {
    // NDJSON: one {"type":"stage"} line as each server stage completes, then a result or error line.
    const enc = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (o: unknown) => controller.enqueue(enc.encode(`${JSON.stringify(o)}\n`));
        try {
          const outcome = await scanAddress(query.data.address, query.data.network, (stage) => send({ type: "stage", stage }));
          send(outcome.ok ? { type: "result", result: outcome.result } : { type: "error", error: { code: outcome.code, message: outcome.message } });
        } catch (err) {
          send({ type: "error", error: describe(err).error });
        }
        controller.close();
      },
    });
    return new Response(stream, {
      headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" },
    });
  }

  try {
    const outcome = await scanAddress(query.data.address, query.data.network);
    if (!outcome.ok) return fail(outcome.code, outcome.message, 400);
    return json({ ok: true, result: outcome.result }, 200);
  } catch (err) {
    const d = describe(err);
    return fail(d.error.code, d.error.message, d.status, d.error.provider);
  }
}

function describe(err: unknown): { status: number; error: { code: ScanErrorCode; message: string; provider?: string } } {
  if (err instanceof UpstreamError) {
    if (err.kind === "timeout") return { status: 504, error: { code: "upstream_timeout", message: `${err.message} No result is shown because the data could not be retrieved. Try again shortly.`, provider: err.provider } };
    if (err.kind === "rate_limited") return { status: 503, error: { code: "upstream_rate_limited", message: `${err.message} No result is shown. Wait a minute and scan again.`, provider: err.provider } };
    return { status: 502, error: { code: "upstream_unavailable", message: `${err.message} No result is shown because the data could not be retrieved.`, provider: err.provider } };
  }
  console.error("[scan] unexpected error", err instanceof Error ? err.message : err);
  return { status: 500, error: { code: "internal", message: "The scan failed unexpectedly. No result is shown." } };
}
