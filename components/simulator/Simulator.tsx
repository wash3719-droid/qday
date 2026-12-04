"use client";

import { useEffect, useRef, useState } from "react";
import { Play, RotateCcw, Shuffle } from "lucide-react";
import { formatMs, trialDivision, type TrialDivisionResult } from "@/lib/simulation/classical";
import type { SimEvent, SimLevel, SimStage } from "@/lib/simulation/events";
import { bitLength, generateSemiprime, isPrime } from "@/lib/simulation/math";
import { runShor, SHOR_MAX_N, SHOR_MIN_N, type ShorResult } from "@/lib/simulation/shor";
import { Circuit } from "./Circuit";
import { Spectrum } from "./Spectrum";

type Algo = "both" | "classical" | "shor";
const SIZES = [
  { bits: 6, label: "6 bits" },
  { bits: 8, label: "8 bits" },
  { bits: 10, label: "10 bits" },
  { bits: 20, label: "20 bits" },
  { bits: 32, label: "32 bits" },
  { bits: 40, label: "40 bits" },
];
const STAGES: { id: SimStage; label: string }[] = [
  { id: "classical", label: "Trial division" },
  { id: "choose", label: "Choose base a" },
  { id: "exponentiate", label: "Modular exponentiation" },
  { id: "measure", label: "Measure work register" },
  { id: "qft", label: "Fourier transform" },
  { id: "sample", label: "Measure counting register" },
  { id: "fractions", label: "Continued fractions" },
  { id: "factors", label: "Compute factors" },
];
const LEVEL_STYLE: Record<SimLevel, string> = {
  stage: "text-fg",
  info: "text-muted",
  calc: "text-accent-hi",
  result: "text-ok",
  warn: "text-warn",
};
const PREFIX: Record<SimLevel, string> = { stage: "▸", info: " ", calc: "=", result: "✓", warn: "!" };

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

export function Simulator() {
  const [N, setN] = useState(221);
  const [known, setKnown] = useState<{ p: number; q: number } | null>({ p: 13, q: 17 });
  const [custom, setCustom] = useState("");
  const [customError, setCustomError] = useState<string | null>(null);
  const [algo, setAlgo] = useState<Algo>("both");
  const [running, setRunning] = useState(false);
  const [events, setEvents] = useState<SimEvent[]>([]);
  const [stage, setStage] = useState<SimStage | null>(null);
  const [reached, setReached] = useState<SimStage[]>([]);
  const [classical, setClassical] = useState<TrialDivisionResult | null>(null);
  const [shor, setShor] = useState<(ShorResult & { computeMs: number }) | null>(null);
  const termRef = useRef<HTMLDivElement>(null);
  const cancelled = useRef(false);

  const shorAllowed = N >= SHOR_MIN_N && N <= SHOR_MAX_N;
  const n = bitLength(N);

  useEffect(() => {
    const el = termRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [events]);
  useEffect(() => () => { cancelled.current = true; }, []);

  function reset() {
    setEvents([]);
    setStage(null);
    setReached([]);
    setClassical(null);
    setShor(null);
  }
  function generate(bits: number) {
    const s = generateSemiprime(bits);
    setN(s.N);
    setKnown({ p: s.p, q: s.q });
    setCustom("");
    setCustomError(null);
    reset();
  }
  function applyCustom() {
    const v = Number(custom.trim());
    if (!Number.isInteger(v) || v < 15 || v > 2 ** 40) return setCustomError("Enter a whole number between 15 and 1,099,511,627,776.");
    if (isPrime(v)) return setCustomError(`${v} is prime, so it has no factors to find. Enter a composite number.`);
    setCustomError(null);
    setN(v);
    setKnown(null);
    reset();
  }

  async function run() {
    reset();
    setRunning(true);
    cancelled.current = false;
    const start = performance.now();
    const buffer: SimEvent[] = [];
    const seen: SimStage[] = [];
    let current: SimStage | null = null;
    let paused = 0;
    const emit = (level: SimLevel, text: string, st?: SimStage) => {
      buffer.push({ t: performance.now() - start, level, text, stage: st });
      if (st) {
        current = st;
        if (!seen.includes(st)) seen.push(st);
      }
    };
    const flush = async () => {
      const t0 = performance.now();
      setEvents([...buffer]);
      setStage(current);
      setReached([...seen]);
      await frame();
      paused += performance.now() - t0;
    };

    try {
      emit("info", `Run started. N = ${N} (${n} bits). Values are small on purpose: this is a teaching simulation.`);
      await flush();
      if (algo !== "shor") {
        setClassical(trialDivision(N, emit));
        await flush();
      }
      if (algo !== "classical") {
        if (!shorAllowed) {
          emit("warn", `Shor simulation skipped: N must be at most ${SHOR_MAX_N} (10 bits). A ${n}-bit N would need 2^${2 * n} amplitudes in memory.`);
        } else {
          const before = paused;
          const res = await runShor({ N, emit, pause: flush });
          if (!cancelled.current) setShor({ ...res, computeMs: res.totalMs - (paused - before) });
        }
      }
      emit("info", "Run finished.", "done");
    } catch (err) {
      emit("warn", `The simulation stopped with an error: ${(err as Error).message}`);
    }
    if (!cancelled.current) {
      await flush();
      setRunning(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-6 xl:grid-cols-[264px_minmax(0,1fr)] 2xl:grid-cols-[272px_minmax(0,1fr)_minmax(0,410px)]">
      {/* Controls */}
      <section aria-label="Parameters" className="grid gap-px self-start overflow-hidden rounded-lg border border-line bg-line md:grid-cols-2 xl:sticky xl:top-24 xl:grid-cols-1">
        <div className="bg-bg p-5">
          <p className="caption">Demonstration modulus</p>
          <p className="mt-2 font-mono text-[30px] leading-none tracking-tight">N = {N.toLocaleString("en-US")}</p>
          <p className="mt-2 text-[12px] text-muted">
            {n} bits.{" "}
            {known ? "Generated as the product of two random primes, which the algorithms must rediscover." : "Entered manually."}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 flex items-center gap-1.5 text-[12px] text-muted"><Shuffle size={13} aria-hidden="true" />Generate</span>
            {SIZES.map((s) => (
              <button key={s.bits} type="button" disabled={running} onClick={() => generate(s.bits)} className="rounded-sm border border-line-strong px-2.5 py-1 font-mono text-[12px] hover:bg-raised disabled:opacity-50">
                {s.label}
              </button>
            ))}
          </div>
          <form className="mt-3 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); applyCustom(); }}>
            <label htmlFor="custom-n" className="text-[12px] text-muted">or enter N</label>
            <input id="custom-n" inputMode="numeric" value={custom} onChange={(e) => setCustom(e.target.value)} disabled={running} placeholder="e.g. 899" aria-invalid={!!customError} aria-describedby="custom-n-err"
              className="h-8 w-36 rounded-sm border border-line-strong bg-panel px-2.5 font-mono text-[13px] focus:border-accent focus:outline-none" />
            <button type="submit" disabled={running || !custom.trim()} className="h-8 rounded-sm border border-line-strong px-3 text-[12px] hover:bg-raised disabled:opacity-50">Use</button>
          </form>
          <p id="custom-n-err" role={customError ? "alert" : undefined} className="mt-1.5 min-h-[18px] text-[12px] text-bad">{customError}</p>
        </div>

        <div className="flex flex-col bg-bg p-5">
          <fieldset>
            <legend className="caption">Algorithm</legend>
            <div className="mt-3 space-y-1.5">
              {([
                ["both", "Both, for comparison"],
                ["classical", "Trial division (classical)"],
                ["shor", "Shor's algorithm (simulated)"],
              ] as const).map(([id, label]) => (
                <label key={id} className={`flex cursor-pointer items-center gap-2.5 rounded-sm border px-3 py-2 text-[13px] ${algo === id ? "border-line-strong bg-raised" : "border-transparent text-muted hover:text-fg"}`}>
                  <input type="radio" name="algo" value={id} checked={algo === id} onChange={() => setAlgo(id)} disabled={running} className="accent-[#91b9e8]" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          {!shorAllowed && algo !== "classical" && (
            <p className="mt-3 text-[12px] leading-relaxed text-warn">
              Shor simulation needs N ≤ {SHOR_MAX_N}. At {n} bits the state vector would hold 2^{2 * n} amplitudes, so only trial division will run.
            </p>
          )}
          <div className="mt-auto flex gap-2 pt-5">
            <button type="button" onClick={run} disabled={running} className="inline-flex h-10 items-center gap-2 rounded-sm btn-primary px-4 text-[14px] disabled:cursor-wait disabled:opacity-60">
              <Play size={14} aria-hidden="true" />
              {running ? "Running" : events.length ? "Run again" : "Run simulation"}
            </button>
            <button type="button" onClick={reset} disabled={running || !events.length} className="btn-ghost inline-flex h-10 items-center gap-2 rounded-sm px-4 text-[14px] disabled:opacity-40">
              <RotateCcw size={14} aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>
      </section>

      {/* Workspace */}
      <div className="grid gap-6 lg:grid-cols-2 xl:contents">
        <section aria-label="Execution terminal" className="flex min-h-[420px] flex-col self-start overflow-hidden rounded-lg border border-line bg-panel xl:order-3 xl:col-span-2 2xl:sticky 2xl:top-24 2xl:col-span-1 2xl:h-[calc(100dvh-8rem)]">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <span className="caption">Execution log</span>
            <span className="font-mono text-[11px] text-dim">{events.length} events, elapsed ms</span>
          </div>
          <div ref={termRef} tabIndex={0} role="log" aria-live="off" aria-label="Simulation events" className="h-[420px] flex-1 overflow-y-auto px-4 py-3 font-mono text-[12px] leading-[1.7] lg:h-auto lg:max-h-[620px] xl:max-h-[440px] 2xl:max-h-none">
            {events.length === 0 ? (
              <p className="text-dim">No run yet. Every line that appears here is emitted by the simulation code as it executes.</p>
            ) : (
              events.map((e, i) => (
                <div key={i} className={`grid grid-cols-[64px_14px_1fr] ${e.level === "stage" ? "mt-2 first:mt-0" : ""}`}>
                  <span className="text-dim">{e.t.toFixed(1).padStart(8, " ")}</span>
                  <span className={LEVEL_STYLE[e.level]}>{PREFIX[e.level]}</span>
                  <span className={`${LEVEL_STYLE[e.level]} break-words`}>{e.text}</span>
                </div>
              ))
            )}
          </div>
        </section>

        <div className="min-w-0 space-y-6 xl:order-2">
          <section aria-label="Progress" className="rounded-md border border-line p-4">
            <p className="caption">Execution progress</p>
            <ol className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-4 lg:grid-cols-2 2xl:grid-cols-4">
              {STAGES.map((s) => {
                const done = reached.includes(s.id);
                const now = stage === s.id && running;
                return (
                  <li key={s.id} className={`flex items-center gap-2 text-[12px] ${now ? "text-fg" : done ? "text-muted" : "text-dim"}`}>
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${now ? "bg-accent" : done ? "bg-ok" : "bg-line-strong"}`} />
                    {s.label}
                  </li>
                );
              })}
            </ol>
          </section>

          <section aria-label="Circuit" className="rounded-md border border-line p-4">
            <p className="caption">Order-finding circuit</p>
            <div className="mt-3">
              <Circuit n={n} t={2 * n} stage={running || shor ? stage : null} />
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">
              The Hadamard layer, both measurements and the Fourier transform act on a simulated state vector. The modular exponentiation block is computed as ordinary arithmetic.
            </p>
          </section>

          {shor && shor.spectrum.length > 0 && (
            <section aria-label="Measurement spectrum" className="rounded-md border border-line p-4">
              <p className="caption">Counting register after the Fourier transform</p>
              <div className="mt-3">
                <Spectrum spectrum={shor.spectrum} peaks={shor.peaks} Q={shor.amplitudes} y={shor.y} r={shor.r} />
              </div>
            </section>
          )}
      {shor && shor.sequence.length > 0 && (
            <section aria-label="Periodic sequence" className="rounded-md border border-line p-4">
              <p className="caption">f(x) = {shor.a}^x mod {N}, first {shor.sequence.length} values</p>
              <div className="mt-3 flex flex-wrap gap-1 font-mono text-[12px]">
                {shor.sequence.map((v, x) => (
                  <span key={x} title={`x = ${x}`} className={`min-w-[38px] rounded-xs border px-1.5 py-1 text-center ${shor.r && x % shor.r === 0 ? "border-accent/60 text-fg" : "border-line text-muted"}`}>
                    {v}
                  </span>
                ))}
              </div>
              {shor.r && <p className="mt-2 text-[12px] text-muted">Outlined values mark x = 0, r, 2r, … with r = {shor.r}. The sequence repeats from each of them.</p>}
            </section>
          )}
        </div>
      </div>
      </div>

      {(classical || shor) && <Comparison N={N} n={n} classical={classical} shor={shor} />}
    </div>
  );
}

function Comparison({ N, n, classical, shor }: { N: number; n: number; classical: TrialDivisionResult | null; shor: (ShorResult & { computeMs: number }) | null }) {
  const cell = "border-t border-line px-4 py-3 align-top text-[13px]";
  const fmt = (f: [number, number] | null | undefined) => (f ? `${f[0]} × ${f[1]}` : "No factors");
  return (
    <section aria-label="Results comparison" className="overflow-hidden rounded-md border border-line">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="bg-panel">
              <th scope="col" className="caption w-[26%] px-4 py-2.5 font-normal">Results for N = {N.toLocaleString("en-US")}</th>
              <th scope="col" className="caption px-4 py-2.5 font-normal">Trial division</th>
              <th scope="col" className="caption px-4 py-2.5 font-normal">Shor&apos;s algorithm</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row" className={`${cell} font-normal text-muted`}>Result</th>
              <td className={`${cell} font-mono`}>{classical ? fmt(classical.factors) : "Not run"}</td>
              <td className={`${cell} font-mono`}>{shor ? (shor.factors ? fmt(shor.factors) : "No factors this run") : "Not run"}</td>
            </tr>
            <tr>
              <th scope="row" className={`${cell} font-normal text-muted`}>
                Measured on this device
                <span className="mt-0.5 block text-[12px] text-dim">Real wall-clock time</span>
              </th>
              <td className={cell}>
                {classical ? <><span className="font-mono">{formatMs(classical.meanMs)}</span> mean over {classical.runs.toLocaleString("en-US")} runs, <span className="font-mono">{classical.divisions.toLocaleString("en-US")}</span> divisions each</> : "—"}
              </td>
              <td className={cell}>
                {shor && shor.amplitudes && shor.circuitRuns > 0 ? (
                  <>
                    <span className="font-mono">{formatMs(shor.computeMs)}</span> of classical simulation: {shor.amplitudes.toLocaleString("en-US")} amplitudes, {shor.circuitRuns} circuit run{shor.circuitRuns === 1 ? "" : "s"}, {shor.basesTried} base{shor.basesTried === 1 ? "" : "s"}
                    <span className="mt-0.5 block text-[12px] text-dim">This is simulator time, not quantum run time.</span>
                  </>
                ) : shor ? "No quantum step was needed" : "—"}
              </td>
            </tr>
            <tr>
              <th scope="row" className={`${cell} font-normal text-muted`}>
                Theoretical scaling
                <span className="mt-0.5 block text-[12px] text-dim">Not measured here</span>
              </th>
              <td className={cell}>
                About √N = 2^({n}/2) divisions, exponential in the bit length. The best known classical method, the number field sieve, is sub-exponential but still super-polynomial.
              </td>
              <td className={cell}>
                On a fault-tolerant quantum computer: polynomial, roughly n³ gate operations for an n-bit number. Simulating it classically, as done here, costs 2^(2n) = 2^{2 * n} amplitudes.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="border-t border-line bg-panel px-4 py-3 text-[12px] leading-relaxed text-muted">
        {classical && shor && shor.circuitRuns > 0
          ? `The simulation took about ${Math.max(1, Math.round(shor.computeMs / Math.max(classical.meanMs, 1e-9))).toLocaleString("en-US")} times longer than trial division. That is expected: `
          : ""}
        A classical simulation of a quantum algorithm does not demonstrate quantum speed-up. It shows the algorithm&apos;s steps. The advantage exists only on quantum hardware, and only at sizes far beyond what can be simulated.
      </p>
    </section>
  );
}
