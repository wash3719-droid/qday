/** Number-theory helpers for small demonstration values. All inputs stay far below 2^53. */

export function gcd(a: number, b: number): number {
  while (b !== 0) [a, b] = [b, a % b];
  return Math.abs(a);
}

/** Modular exponentiation that is exact for mod < 2^26 (products stay below 2^53). */
export function modPow(base: number, exp: number, mod: number): number {
  let result = 1;
  let b = base % mod;
  let e = exp;
  while (e > 0) {
    if (e & 1) result = (result * b) % mod;
    b = (b * b) % mod;
    e = Math.floor(e / 2);
  }
  return result;
}

export function isPrime(n: number): boolean {
  if (n < 2) return false;
  if (n % 2 === 0) return n === 2;
  for (let d = 3; d * d <= n; d += 2) if (n % d === 0) return false;
  return true;
}

export const bitLength = (n: number) => (n <= 0 ? 0 : Math.floor(Math.log2(n)) + 1);

/** Returns [base, k] if n = base^k with k >= 2, otherwise null. */
export function perfectPower(n: number): [number, number] | null {
  for (let k = 2; k <= Math.log2(n); k++) {
    const r = Math.round(Math.pow(n, 1 / k));
    for (const c of [r - 1, r, r + 1]) if (c > 1 && Math.pow(c, k) === n) return [c, k];
  }
  return null;
}

export type Rng = () => number;

function randomPrime(bits: number, rng: Rng): number {
  const lo = 2 ** (bits - 1);
  const hi = 2 ** bits - 1;
  for (;;) {
    const c = (lo + Math.floor(rng() * (hi - lo + 1))) | 1;
    if (c <= hi && isPrime(c)) return c;
  }
}

/** A semiprime N = p * q with exactly `bits` bits, built from two distinct odd primes. */
export function generateSemiprime(bits: number, rng: Rng = Math.random): { N: number; p: number; q: number } {
  if (bits < 6 || bits > 40) throw new RangeError("bits must be between 6 and 40");
  const pBits = Math.floor(bits / 2);
  const qBits = bits - pBits;
  for (;;) {
    const p = randomPrime(Math.max(pBits, 2), rng);
    const q = randomPrime(Math.max(qBits, 2), rng);
    const N = p * q;
    if (p !== q && p > 2 && q > 2 && bitLength(N) === bits) return { N, p: Math.min(p, q), q: Math.max(p, q) };
  }
}

/** Convergents p/q of the continued fraction of num/den, in order. */
export function convergents(num: number, den: number): { p: number; q: number }[] {
  const out: { p: number; q: number }[] = [];
  let [a, b] = [num, den];
  let [p0, q0, p1, q1] = [0, 1, 1, 0];
  while (b !== 0) {
    const k = Math.floor(a / b);
    [a, b] = [b, a - k * b];
    [p0, q0, p1, q1] = [p1, q1, k * p1 + p0, k * q1 + q0];
    out.push({ p: p1, q: q1 });
  }
  return out;
}
