"use client";

import { useEffect, useState } from "react";
import { Circuit } from "@/components/simulator/Circuit";
import { gcd, modPow } from "@/lib/simulation/math";
import { Frame } from "./Frame";

const N = 15;
const BASES = [2, 4, 7, 8, 11, 13, 14];
const LENGTH = 12;
const Q = 256;

/** A live toy calculation: the period of a^x mod 15, computed in the browser as it is revealed. */
export function PeriodDemo() {
  const [a, setA] = useState(7);
  const [shown, setShown] = useState(LENGTH);

  useEffect(() => {
    if (shown >= LENGTH) return;
    const id = setTimeout(() => setShown((s) => s + 1), 150);
    return () => clearTimeout(id);
  }, [shown]);

  const seq = Array.from({ length: LENGTH }, (_, x) => modPow(a, x, N));
  const r = seq.findIndex((v, x) => x > 0 && v === 1);
  const done = shown >= LENGTH;
  const half = r % 2 === 0 ? modPow(a, r / 2, N) : null;
  const trivial = half === N - 1;
  const factors = half !== null && !trivial ? [gcd(half - 1, N), gcd(half + 1, N)] : null;
  const peaks = Array.from({ length: r }, (_, k) => (k * Q) / r);

  return (
    <Frame path="quantdash / break" note="Live calculation, N = 15">
      <div className="p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="caption">Base a</span>
          <div role="group" aria-label="Choose a base" className="flex flex-wrap gap-1">
            {BASES.map((b) => (
              <button key={b} type="button" aria-pressed={a === b} onClick={() => { setA(b); setShown(0); }}
                className={`h-8 min-w-9 rounded-sm border px-2 font-mono text-[12.5px] ${a === b ? "border-fg/60 bg-raised text-fg" : "border-line text-muted hover:border-line-strong hover:text-fg"}`}>
                {b}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6">
          <Circuit n={4} t={8} stage={!done ? "exponentiate" : "qft"} />
        </div>

        <div className="mt-6 grid gap-x-8 gap-y-6 border-t border-line pt-6 md:grid-cols-2">
          <div>
            <p className="caption">Classical: {a}^x mod 15</p>
            <div className="mt-3 grid grid-cols-6 gap-1 font-mono text-[12.5px]" aria-live="off">
              {seq.map((v, x) => (
                <span key={x} className={`flex h-9 items-center justify-center rounded-xs border transition-colors duration-200 ${x >= shown ? "border-line text-transparent" : done && x % r === 0 ? "border-accent/70 text-fg" : "border-line-strong text-muted"}`}>
                  {v}
                </span>
              ))}
            </div>
            <p className="mt-3 min-h-[20px] font-mono text-[12.5px] text-muted">
              {done ? <>repeats every <span className="text-fg">r = {r}</span> steps</> : <span className="q-pulse">computing x = {shown}</span>}
            </p>
          </div>
          <div>
            <p className="caption">Quantum step: where a measurement lands</p>
            <svg viewBox="0 0 256 54" className="mt-3 w-full" role="img" aria-label={`Measurement peaks at multiples of ${Q / r}`}>
              <line x1="0" x2="256" y1="40" y2="40" stroke="var(--color-line-strong)" />
              {done && peaks.map((p, i) => (
                <g key={`${a}-${p}`}>
                  <line x1={p + 0.5} x2={p + 0.5} y1="40" y2="6" stroke="var(--color-accent)" strokeWidth="1.5" className="q-draw" style={{ ["--len" as string]: 34, ["--delay" as string]: `${i * 90}ms` }} />
                  <text x={Math.min(p + 3, 236)} y="52" fill="var(--color-muted)" fontSize="7.5" fontFamily="var(--font-mono)">{p}</text>
                </g>
              ))}
            </svg>
            <p className="mt-2 font-mono text-[12.5px] text-muted">
              {done ? <>peaks at multiples of 256 / r = <span className="text-fg">{Q / r}</span></> : " "}
            </p>
          </div>
        </div>

        <div className="mt-6 min-h-[58px] border-t border-line pt-5 font-mono text-[13px] leading-relaxed">
          {!done ? (
            <span className="text-dim">waiting for the period</span>
          ) : factors ? (
            <>
              <p className="text-muted">gcd({a}^{r / 2} − 1, 15) = <span className="text-fg">{factors[0]}</span>   gcd({a}^{r / 2} + 1, 15) = <span className="text-fg">{factors[1]}</span></p>
              <p className="mt-1 text-ok">15 = {Math.min(...factors)} × {Math.max(...factors)}</p>
            </>
          ) : (
            <p className="text-warn">{a}^{r / 2} ≡ −1 (mod 15), so this base gives only trivial factors. The algorithm would pick another.</p>
          )}
        </div>
      </div>
    </Frame>
  );
}
