import type { SimStage } from "@/lib/simulation/events";

const ACTIVE: Record<string, SimStage[]> = {
  h: ["setup", "choose"],
  u: ["exponentiate"],
  mw: ["measure"],
  qft: ["qft"],
  mc: ["sample", "fractions", "factors"],
};

/** Schematic of the order-finding circuit. The highlighted block follows the simulation's current stage. */
export function Circuit({ n, t, stage }: { n: number; t: number; stage: SimStage | null }) {
  const on = (k: keyof typeof ACTIVE) => !!stage && ACTIVE[k].includes(stage);
  const box = (k: keyof typeof ACTIVE) => ({
    fill: on(k) ? "rgba(145,185,232,0.12)" : "#101216",
    stroke: on(k) ? "#91b9e8" : "#30343c",
    strokeWidth: on(k) ? 1.5 : 1,
  });
  const label = { fill: "#f4f4f5", fontSize: 12, fontFamily: "var(--font-mono)", textAnchor: "middle" as const };
  const small = { fill: "#8b929c", fontSize: 10.5, fontFamily: "var(--font-mono)" };
  const wiresTop = [34, 58, 82];
  const wiresBottom = [136, 160];
  return (
    <svg viewBox="-34 0 674 210" className="w-full" role="img" aria-label={`Order-finding circuit with a ${t}-qubit counting register and a ${n}-qubit work register`}>
      {wiresTop.map((y) => <line key={y} x1="92" x2="610" y1={y} y2={y} stroke="#30343c" />)}
      {wiresBottom.map((y) => <line key={y} x1="92" x2="610" y1={y} y2={y} stroke="#30343c" />)}
      <text x="-34" y="54" {...small}>counting</text>
      <text x="-34" y="68" {...small}>{`t = ${t} qubits`}</text>
      <text x="-34" y="144" {...small}>work</text>
      <text x="-34" y="158" {...small}>{`n = ${n} qubits`}</text>
      <text x="80" y="62" {...small} textAnchor="end">|0⟩</text>
      <text x="80" y="152" {...small} textAnchor="end">|1⟩</text>

      {on("h") && wiresTop.map((y) => <line key={`fh${y}`} className="q-flow" x1="92" x2="112" y1={y} y2={y} stroke="#91b9e8" strokeWidth="1.4" />)}
      {on("u") && <line className="q-flow" x1="156" x2="262" y1="58" y2="58" stroke="#91b9e8" strokeWidth="1.4" />}
      {on("u") && wiresBottom.map((y) => <line key={`fu${y}`} className="q-flow" x1="92" x2="196" y1={y} y2={y} stroke="#91b9e8" strokeWidth="1.4" />)}
      {on("mw") && wiresBottom.map((y) => <line key={`fm${y}`} className="q-flow" x1="328" x2="356" y1={y} y2={y} stroke="#91b9e8" strokeWidth="1.4" />)}
      {on("qft") && wiresTop.map((y) => <line key={`fq${y}`} className="q-flow" x1="156" x2="424" y1={y} y2={y} stroke="#91b9e8" strokeWidth="1.4" />)}
      {on("mc") && <line className="q-flow" x1="500" x2="530" y1="58" y2="58" stroke="#91b9e8" strokeWidth="1.4" />}
      <rect x="112" y="22" width="44" height="72" rx="2" {...box("h")} />
      <text x="134" y="62" {...label}>H</text>

      <line x1="262" x2="262" y1="58" y2="124" stroke={on("u") ? "#91b9e8" : "#30343c"} />
      <circle cx="262" cy="58" r="3.5" fill={on("u") ? "#91b9e8" : "#8b929c"} />
      <rect x="196" y="124" width="132" height="48" rx="2" {...box("u")} />
      <text x="262" y="152" {...label}>aˣ mod N</text>

      <rect x="356" y="128" width="40" height="40" rx="2" {...box("mw")} />
      <path d="M366 154a10 10 0 0 1 20 0M376 154l7-10" fill="none" stroke={on("mw") ? "#91b9e8" : "#8b929c"} strokeWidth="1.2" />

      <rect x="424" y="22" width="76" height="72" rx="2" {...box("qft")} />
      <text x="462" y="62" {...label}>QFT</text>

      <rect x="530" y="38" width="40" height="40" rx="2" {...box("mc")} />
      <path d="M540 64a10 10 0 0 1 20 0M550 64l7-10" fill="none" stroke={on("mc") ? "#91b9e8" : "#8b929c"} strokeWidth="1.2" />
      <text x="550" y="100" {...small} textAnchor="middle">y</text>

      <text x="134" y="198" {...small} textAnchor="middle">superpose</text>
      <text x="262" y="198" {...small} textAnchor="middle">evaluated directly</text>
      <text x="462" y="198" {...small} textAnchor="middle">{`${(2 ** t).toLocaleString("en-US")} amplitudes`}</text>
      <text x="550" y="198" {...small} textAnchor="middle">sampled</text>
    </svg>
  );
}
