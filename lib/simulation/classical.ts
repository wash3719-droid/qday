import type { SimEmit } from "./events";

export interface TrialDivisionResult {
  N: number;
  factors: [number, number] | null;
  /** Candidate divisors tested in one run. */
  divisions: number;
  /** Mean wall-clock time of one run, in milliseconds. */
  meanMs: number;
  /** Runs timed to obtain the mean (small inputs finish below timer resolution). */
  runs: number;
}

function once(N: number): { factor: number | null; divisions: number } {
  let divisions = 1;
  if (N % 2 === 0) return { factor: 2, divisions };
  for (let d = 3; d * d <= N; d += 2) {
    divisions++;
    if (N % d === 0) return { factor: d, divisions };
  }
  return { factor: null, divisions };
}

/** Classical factoring by trial division. Emits the real candidates it tests. */
export function trialDivision(N: number, emit: SimEmit, now: () => number = () => performance.now()): TrialDivisionResult {
  emit("stage", `Trial division on N = ${N}`, "classical");
  emit("info", `Testing 2, then odd candidates d while d² ≤ N (up to ${Math.floor(Math.sqrt(N))}).`);

  // Narrated pass: log the first candidates and the hit.
  const shown: string[] = [];
  let d = 2;
  let found: number | null = null;
  let count = 0;
  while (d * d <= N) {
    count++;
    const rem = N % d;
    if (shown.length < 6) shown.push(`${N} mod ${d} = ${rem}`);
    if (rem === 0) {
      found = d;
      break;
    }
    d = d === 2 ? 3 : d + 2;
  }
  for (const s of shown) emit("calc", s);
  if (count > shown.length) emit("info", `… ${count - shown.length} further candidates tested.`);

  // Timed passes: repeat until at least ~8 ms has elapsed so the mean is meaningful.
  let runs = 0;
  let last = once(N);
  const start = now();
  let elapsed = 0;
  do {
    last = once(N);
    runs++;
    elapsed = now() - start;
  } while (elapsed < 8 && runs < 2_000_000);
  const meanMs = elapsed / runs;

  if (found === null) {
    emit("warn", `No divisor found up to √N: ${N} is prime, so there is nothing to factor.`);
    return { N, factors: null, divisions: last.divisions, meanMs, runs };
  }
  const other = N / found;
  emit("result", `Divisor found: ${found}. ${N} = ${found} × ${other}.`);
  emit("info", `${last.divisions} divisions per run. Mean time ${formatMs(meanMs)} over ${runs.toLocaleString("en-US")} timed runs.`);
  return { N, factors: [found, other], divisions: last.divisions, meanMs, runs };
}

export function formatMs(ms: number): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s`;
  if (ms >= 1) return `${ms.toFixed(2)} ms`;
  if (ms >= 0.001) return `${(ms * 1000).toFixed(2)} µs`;
  return `${(ms * 1e6).toFixed(0)} ns`;
}
