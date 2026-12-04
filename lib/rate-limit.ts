/** Fixed-window in-memory limiter keyed by client IP. Per server instance. */
interface Window { start: number; count: number }
const windows = new Map<string, Window>();

export interface RateDecision { allowed: boolean; remaining: number; retryAfterSec: number }

export function rateLimit(key: string, limit: number, windowMs: number): RateDecision {
  const now = Date.now();
  if (windows.size > 5000) {
    for (const [k, w] of windows) if (now - w.start >= windowMs) windows.delete(k);
  }
  const w = windows.get(key);
  if (!w || now - w.start >= windowMs) {
    windows.set(key, { start: now, count: 1 });
    return { allowed: true, remaining: limit - 1, retryAfterSec: 0 };
  }
  if (w.count >= limit) {
    return { allowed: false, remaining: 0, retryAfterSec: Math.ceil((w.start + windowMs - now) / 1000) };
  }
  w.count += 1;
  return { allowed: true, remaining: limit - w.count, retryAfterSec: 0 };
}

export function clientKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}
