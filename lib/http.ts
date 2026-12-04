export type UpstreamKind = "timeout" | "rate_limited" | "http" | "network" | "invalid";

export class UpstreamError extends Error {
  constructor(
    public provider: string,
    public kind: UpstreamKind,
    public status: number | null,
    message: string,
  ) {
    super(message);
    this.name = "UpstreamError";
  }
}

export const DEFAULT_TIMEOUT_MS = 9000;

/** fetch + JSON with a hard timeout and typed failures. Never returns partial or substitute data. */
export async function fetchJson<T>(provider: string, url: string, init: RequestInit = {}, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
  try {
    return await fetchJsonOnce<T>(provider, url, init, timeoutMs);
  } catch (err) {
    // One retry for transient server-side failures. Timeouts and rate limits are reported immediately.
    const transient = err instanceof UpstreamError && (err.kind === "network" || (err.kind === "http" && (err.status ?? 0) >= 500));
    if (!transient) throw err;
    await new Promise((r) => setTimeout(r, 350));
    return fetchJsonOnce<T>(provider, url, init, timeoutMs);
  }
}

async function fetchJsonOnce<T>(provider: string, url: string, init: RequestInit, timeoutMs: number): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: "application/json", ...(init.headers ?? {}) },
    });
  } catch (err) {
    const name = (err as Error)?.name;
    if (name === "TimeoutError" || name === "AbortError") {
      throw new UpstreamError(provider, "timeout", null, `${provider} did not respond within ${timeoutMs / 1000}s.`);
    }
    throw new UpstreamError(provider, "network", null, `Could not reach ${provider}.`);
  }
  if (res.status === 429) throw new UpstreamError(provider, "rate_limited", 429, `${provider} is rate limiting requests.`);
  if (!res.ok) throw new UpstreamError(provider, "http", res.status, `${provider} returned HTTP ${res.status}.`);
  try {
    return (await res.json()) as T;
  } catch {
    throw new UpstreamError(provider, "invalid", res.status, `${provider} returned a response that could not be parsed.`);
  }
}

export interface RpcOk<T> { result: T }
interface RpcEnvelope<T> { result?: T; error?: { code: number; message: string } }

export async function jsonRpc<T>(provider: string, url: string, method: string, params: unknown[] = [], timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
  const body = await fetchJson<RpcEnvelope<T>>(
    provider,
    url,
    { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) },
    timeoutMs,
  );
  if (body.error) {
    const rate = body.error.code === 429 || /rate|too many/i.test(body.error.message);
    throw new UpstreamError(provider, rate ? "rate_limited" : "invalid", null, `${provider}: ${body.error.message}`);
  }
  if (body.result === undefined) throw new UpstreamError(provider, "invalid", null, `${provider} returned an empty result.`);
  return body.result;
}
