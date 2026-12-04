import type { SimEmit } from "./events";
import { bitLength, convergents, gcd, isPrime, modPow, perfectPower, type Rng } from "./math";

/** Largest modulus the simulator accepts: 10 bits, so the counting register has 2^20 amplitudes. */
export const SHOR_MAX_N = 1023;
export const SHOR_MIN_N = 15;

export interface Peak { y: number; probability: number }

export interface ShorResult {
  N: number;
  factors: [number, number] | null;
  /** Base that produced the factors (or the last one tried). */
  a: number;
  /** Period found by the simulation, if any. */
  r: number | null;
  /** Bits in N. */
  n: number;
  /** Counting-register qubits (2n). */
  t: number;
  /** Amplitudes held in memory: 2^t. */
  amplitudes: number;
  /** Measured counting-register value that led to the period. */
  y: number | null;
  /** First values of a^x mod N for the successful base. */
  sequence: number[];
  /** Probability spectrum after the QFT, reduced to at most 512 bins (maximum per bin). */
  spectrum: number[];
  peaks: Peak[];
  basesTried: number;
  circuitRuns: number;
  /** Wall-clock time spent in the Fourier transform(s), ms. */
  qftMs: number;
  totalMs: number;
  failure?: string;
}

/** In-place iterative radix-2 FFT, normalised by 1/sqrt(n). Sign +1 matches the QFT convention. */
export function qft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (2 * Math.PI) / len;
    const wRe = Math.cos(ang);
    const wIm = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cRe = 1;
      let cIm = 0;
      for (let k = 0; k < half; k++) {
        const uRe = re[i + k];
        const uIm = im[i + k];
        const vRe = re[i + k + half] * cRe - im[i + k + half] * cIm;
        const vIm = re[i + k + half] * cIm + im[i + k + half] * cRe;
        re[i + k] = uRe + vRe;
        im[i + k] = uIm + vIm;
        re[i + k + half] = uRe - vRe;
        im[i + k + half] = uIm - vIm;
        const nRe = cRe * wRe - cIm * wIm;
        cIm = cRe * wIm + cIm * wRe;
        cRe = nRe;
      }
    }
  }
  const s = 1 / Math.sqrt(n);
  for (let i = 0; i < n; i++) {
    re[i] *= s;
    im[i] *= s;
  }
}

/** Recover a period from a measured y using continued fractions, checking each candidate. */
export function periodFromMeasurement(y: number, Q: number, a: number, N: number): { r: number | null; tried: { p: number; q: number }[] } {
  // y = 0 says nothing about the period, and a denominator of 1 would turn the check into a blind search.
  if (y === 0) return { r: null, tried: [] };
  const tried = convergents(y, Q).filter((c) => c.q > 1 && c.q < N);
  for (const c of tried) {
    // A convergent s/r in lowest terms can hide a common factor, so small multiples are checked too.
    for (let k = 1; k * c.q < N && k <= 8; k++) {
      if (modPow(a, k * c.q, N) === 1) return { r: k * c.q, tried };
    }
  }
  return { r: null, tried };
}

export interface ShorOptions {
  N: number;
  /** Optional fixed first base. */
  a?: number;
  rng?: Rng;
  emit: SimEmit;
  /** Awaited between steps so a UI can paint. */
  pause?: () => Promise<void>;
  now?: () => number;
}

const MAX_BASES = 12;
const MAX_SHOTS = 6;

/**
 * Educational simulation of Shor's algorithm.
 *
 * What is simulated: the full state vector of the 2n-qubit counting register (2^(2n) complex
 * amplitudes), the measurement of the work register, the quantum Fourier transform, and a sampled
 * measurement of the result. What is not: the modular-exponentiation circuit, which is evaluated
 * directly as a^x mod N instead of gate by gate. Cost on a classical machine grows as 2^(2n).
 */
export async function runShor(opts: ShorOptions): Promise<ShorResult> {
  const { N, emit } = opts;
  const rng = opts.rng ?? Math.random;
  const pause = opts.pause ?? (async () => {});
  const now = opts.now ?? (() => performance.now());
  const started = now();
  const n = bitLength(N);
  const t = 2 * n;
  const Q = 2 ** t;

  const base: ShorResult = {
    N, factors: null, a: 0, r: null, n, t, amplitudes: Q, y: null, sequence: [], spectrum: [], peaks: [],
    basesTried: 0, circuitRuns: 0, qftMs: 0, totalMs: 0,
  };
  const finish = (patch: Partial<ShorResult>): ShorResult => ({ ...base, ...patch, totalMs: now() - started });

  emit("stage", `Shor's algorithm (simulated) on N = ${N}`, "setup");
  if (!Number.isInteger(N) || N < SHOR_MIN_N || N > SHOR_MAX_N) {
    emit("warn", `N must be between ${SHOR_MIN_N} and ${SHOR_MAX_N} for the simulator.`);
    return finish({ failure: "out_of_range" });
  }
  if (N % 2 === 0) {
    emit("result", `N is even: ${N} = 2 × ${N / 2}. No quantum step is needed.`, "factors");
    return finish({ factors: [2, N / 2] });
  }
  if (isPrime(N)) {
    emit("warn", `${N} is prime. Shor's algorithm factors composite numbers.`);
    return finish({ failure: "prime" });
  }
  const pp = perfectPower(N);
  if (pp) {
    emit("result", `N is a perfect power: ${N} = ${pp[0]}^${pp[1]}. Found classically.`, "factors");
    return finish({ factors: [pp[0], N / pp[0]] });
  }
  emit("info", `N has n = ${n} bits. Counting register: t = 2n = ${t} qubits, Q = 2^${t} = ${Q.toLocaleString("en-US")} amplitudes.`);
  emit("info", `Work register: ${n} qubits. Its modular exponentiation is evaluated directly, not as gates.`);
  await pause();

  const re = new Float64Array(Q);
  const im = new Float64Array(Q);
  const f = new Uint16Array(Q);
  const used = new Set<number>();
  let qftMs = 0;
  let circuitRuns = 0;
  let last: Partial<ShorResult> = {};

  for (let attempt = 1; attempt <= MAX_BASES; attempt++) {
    let a = attempt === 1 && opts.a ? opts.a : 0;
    if (!a) {
      do a = 2 + Math.floor(rng() * (N - 3));
      while (used.has(a) && used.size < N - 3);
    }
    used.add(a);
    emit("stage", `Base ${attempt}: a = ${a}`, "choose");
    const g = gcd(a, N);
    emit("calc", `gcd(${a}, ${N}) = ${g}`);
    if (g !== 1) {
      emit("info", `a shares a factor with N, which would give the answer without any quantum step. Choosing another base to demonstrate period finding.`);
      continue;
    }

    // Modular exponentiation: f(x) = a^x mod N for every basis state x of the counting register.
    emit("stage", `Computing f(x) = ${a}^x mod ${N} for all ${Q.toLocaleString("en-US")} basis states`, "exponentiate");
    let v = 1;
    for (let x = 0; x < Q; x++) {
      f[x] = v;
      v = (v * a) % N;
    }
    const sequence = Array.from(f.subarray(0, 32));
    emit("calc", `f(0..11) = ${sequence.slice(0, 12).join(", ")}, …`);
    await pause();

    let r: number | null = null;
    let yUsed: number | null = null;
    let spectrum: number[] = [];
    let peaks: Peak[] = [];

    for (let shot = 1; shot <= MAX_SHOTS && r === null; shot++) {
      circuitRuns++;
      // Measure the work register: pick a basis state uniformly, keep every x with the same f(x).
      const x0 = Math.floor(rng() * Q);
      const observed = f[x0];
      let M = 0;
      for (let x = 0; x < Q; x++) if (f[x] === observed) M++;
      const amp = 1 / Math.sqrt(M);
      for (let x = 0; x < Q; x++) {
        re[x] = f[x] === observed ? amp : 0;
        im[x] = 0;
      }
      emit("stage", `Circuit run ${shot}: work register measured as ${observed}`, "measure");
      emit("info", `Counting register collapses to ${M.toLocaleString("en-US")} basis states of equal amplitude ${amp.toExponential(3)}.`);
      await pause();

      emit("stage", `Applying the quantum Fourier transform to ${Q.toLocaleString("en-US")} amplitudes`, "qft");
      const q0 = now();
      qft(re, im);
      const dt = now() - q0;
      qftMs += dt;
      emit("info", `Transform finished in ${dt.toFixed(1)} ms on this device.`);

      // Probabilities, cumulative sampling, peak detection and a binned spectrum for display.
      const bins = Math.min(512, Q);
      const per = Q / bins;
      const spec = new Array<number>(bins).fill(0);
      const top: Peak[] = [];
      const target = rng();
      let cum = 0;
      let y = -1;
      let total = 0;
      for (let k = 0; k < Q; k++) {
        const p = re[k] * re[k] + im[k] * im[k];
        total += p;
        const b = Math.floor(k / per);
        if (p > spec[b]) spec[b] = p;
        if (y < 0) {
          cum += p;
          if (cum >= target) y = k;
        }
        if (top.length < 8 || p > top[top.length - 1].probability) {
          top.push({ y: k, probability: p });
          top.sort((u, w) => w.probability - u.probability);
          if (top.length > 8) top.pop();
        }
      }
      if (y < 0) y = Q - 1;
      spectrum = spec;
      peaks = top;
      emit("calc", `Total probability after transform: ${total.toFixed(9)} (should be 1).`);
      emit("calc", `Highest peaks at y = ${top.slice(0, 5).map((p) => `${p.y} (${(p.probability * 100).toFixed(2)}%)`).join(", ")}`);
      emit("stage", `Measured counting register: y = ${y}`, "sample");
      await pause();

      emit("stage", `Continued fractions of y / Q = ${y} / ${Q}`, "fractions");
      const res = periodFromMeasurement(y, Q, a, N);
      emit("calc", `Convergents with denominator < N: ${res.tried.length ? res.tried.map((c) => `${c.p}/${c.q}`).join(", ") : "none"}`);
      if (res.r !== null) {
        r = res.r;
        yUsed = y;
        emit("calc", `Check: ${a}^${r} mod ${N} = ${modPow(a, r, N)}. Period r = ${r}.`);
      } else {
        emit("warn", y === 0 ? "Measured y = 0, which carries no information about the period. Running the circuit again." : "No convergent gave a valid period. This happens with real hardware too. Running the circuit again.");
      }
      await pause();
    }

    last = { a, r, y: yUsed, sequence, spectrum, peaks };
    if (r === null) {
      emit("warn", `No period recovered for a = ${a} in ${MAX_SHOTS} runs. Trying another base.`);
      continue;
    }
    emit("stage", `Classical post-processing with r = ${r}`, "factors");
    if (r % 2 === 1) {
      emit("warn", `r is odd, so a^(r/2) is not an integer power. Trying another base.`);
      continue;
    }
    const half = modPow(a, r / 2, N);
    emit("calc", `${a}^(${r}/2) mod ${N} = ${half}`);
    if (half === N - 1) {
      emit("warn", `a^(r/2) ≡ −1 (mod N), which yields only trivial factors. Trying another base.`);
      continue;
    }
    const p = gcd(half - 1, N);
    const q = gcd(half + 1, N);
    emit("calc", `gcd(${half} − 1, ${N}) = ${p}`);
    emit("calc", `gcd(${half} + 1, ${N}) = ${q}`);
    const factor = [p, q].find((c) => c > 1 && c < N);
    if (!factor) {
      emit("warn", "Only trivial factors found. Trying another base.");
      continue;
    }
    const pair: [number, number] = [Math.min(factor, N / factor), Math.max(factor, N / factor)];
    emit("result", `${N} = ${pair[0]} × ${pair[1]}. Verified: ${pair[0] * pair[1] === N ? "product matches N" : "MISMATCH"}.`, "done");
    return finish({ ...last, factors: pair, basesTried: attempt, circuitRuns, qftMs });
  }

  emit("warn", `No factors after ${MAX_BASES} bases. The algorithm is probabilistic; run it again.`);
  return finish({ ...last, basesTried: MAX_BASES, circuitRuns, qftMs, failure: "exhausted" });
}
