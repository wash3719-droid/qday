import { describe, expect, it } from "vitest";
import { trialDivision } from "@/lib/simulation/classical";
import type { SimEvent } from "@/lib/simulation/events";
import { convergents, gcd, generateSemiprime, isPrime, modPow, perfectPower, bitLength } from "@/lib/simulation/math";
import { periodFromMeasurement, qft, runShor } from "@/lib/simulation/shor";

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}
const collect = () => {
  const events: SimEvent[] = [];
  return { events, emit: (level: SimEvent["level"], text: string, stage?: SimEvent["stage"]) => { events.push({ t: 0, level, text, stage }); } };
};

describe("math", () => {
  it("basics", () => {
    expect(gcd(48, 15)).toBe(3);
    expect(modPow(7, 4, 15)).toBe(1);
    expect(modPow(3, 200, 1019)).toBe(Number(3n ** 200n % 1019n));
    expect(isPrime(1009)).toBe(true);
    expect(isPrime(1001)).toBe(false);
    expect(perfectPower(243)).toEqual([3, 5]);
    expect(perfectPower(221)).toBeNull();
    expect(convergents(192, 256).map((c) => `${c.p}/${c.q}`)).toContain("3/4");
  });
  it("generates semiprimes of the requested size", () => {
    for (const bits of [6, 8, 10, 16, 24, 32, 40]) {
      const { N, p, q } = generateSemiprime(bits, seeded(bits));
      expect(p * q).toBe(N);
      expect(isPrime(p) && isPrime(q) && p !== q).toBe(true);
      expect(bitLength(N)).toBe(bits);
    }
  });
});

describe("trial division", () => {
  it("factors semiprimes and reports primes", () => {
    const c = collect();
    const r = trialDivision(221, c.emit);
    expect(r.factors).toEqual([13, 17]);
    expect(r.divisions).toBe(7); // 2, 3, 5, 7, 9, 11, 13
    expect(c.events.some((e) => e.text.includes("221 mod 3 = 2"))).toBe(true);
    expect(trialDivision(1009, collect().emit).factors).toBeNull();
    const big = generateSemiprime(40, seeded(1));
    expect(trialDivision(big.N, collect().emit).factors).toEqual([big.p, big.q]);
  });
});

describe("qft", () => {
  it("is unitary and maps a period-4 comb to peaks at multiples of Q/4", () => {
    const Q = 256;
    const re = new Float64Array(Q), im = new Float64Array(Q);
    for (let x = 1; x < Q; x += 4) re[x] = 1 / Math.sqrt(Q / 4);
    qft(re, im);
    const p = Array.from(re, (v, i) => v * v + im[i] * im[i]);
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    for (const y of [0, 64, 128, 192]) expect(p[y]).toBeCloseTo(0.25, 10);
    expect(p[1]).toBeCloseTo(0, 10);
  });
});

describe("shor simulation", () => {
  it("recovers the period of 7 mod 15 from an ideal measurement", () => {
    expect(periodFromMeasurement(192, 256, 7, 15).r).toBe(4);
    expect(periodFromMeasurement(0, 256, 7, 15).r).toBeNull();
  });
  it("factors 15 with a = 7", async () => {
    const c = collect();
    const r = await runShor({ N: 15, a: 7, rng: seeded(3), emit: c.emit });
    expect(r.factors).toEqual([3, 5]);
    expect(r.r).toBe(4);
    expect(r.t).toBe(8);
    expect(c.events.some((e) => e.stage === "qft")).toBe(true);
  });
  it("factors a range of semiprimes and every reported factorisation is correct", async () => {
    for (const [N, seed] of [[21, 1], [35, 2], [77, 3], [143, 4], [221, 5], [323, 6], [899, 7], [1007, 8]] as const) {
      const r = await runShor({ N, rng: seeded(seed), emit: () => {} });
      expect(r.factors, `N=${N}`).not.toBeNull();
      expect(r.factors![0] * r.factors![1]).toBe(N);
      expect(r.factors![0]).toBeGreaterThan(1);
      if (r.r) expect(modPow(r.a, r.r, N)).toBe(1);
      expect(r.spectrum.length).toBeLessThanOrEqual(512);
    }
  });
  it("handles even, prime, prime-power and out-of-range input without a quantum step", async () => {
    expect((await runShor({ N: 22, emit: () => {} })).factors).toEqual([2, 11]);
    expect((await runShor({ N: 1009, emit: () => {} })).failure).toBe("prime");
    expect((await runShor({ N: 243, emit: () => {} })).factors).toEqual([3, 81]);
    expect((await runShor({ N: 4087, emit: () => {} })).failure).toBe("out_of_range");
  });
});
