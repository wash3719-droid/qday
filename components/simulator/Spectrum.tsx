import type { Peak } from "@/lib/simulation/shor";

/** Measurement probabilities of the counting register after the QFT, from the simulated state vector. */
export function Spectrum({ spectrum, peaks, Q, y, r }: { spectrum: number[]; peaks: Peak[]; Q: number; y: number | null; r: number | null }) {
  const W = 640, H = 170, L = 8, B = 22;
  const max = Math.max(...spectrum, 1e-12);
  const bw = (W - L) / spectrum.length;
  const d = spectrum.map((p, i) => (p <= max * 0.002 ? "" : `M${(L + i * bw + bw / 2).toFixed(2)} ${H - B}V${(H - B - (p / max) * (H - B - 10)).toFixed(2)}`)).join("");
  const mark = y !== null ? L + (y / Q) * (W - L) : null;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Probability of each measurement outcome after the quantum Fourier transform">
        <line x1={L} x2={W} y1={H - B} y2={H - B} stroke="#2b3038" />
        <path d={d} stroke="#2f6bff" strokeWidth={Math.max(1, bw * 0.9)} fill="none" />
        {mark !== null && <path d={`M${mark} 4v${H - B - 4}`} stroke="#c99a45" strokeDasharray="3 3" strokeWidth="1" />}
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <text key={f} x={L + f * (W - L)} y={H - 6} fill="#858994" fontSize="10.5" fontFamily="var(--font-mono)" textAnchor={f === 0 ? "start" : f === 1 ? "end" : "middle"}>
            {f === 0 ? "y = 0" : f === 1 ? `Q = ${Q.toLocaleString("en-US")}` : `${f}Q`}
          </text>
        ))}
      </svg>
      <p className="mt-2 text-[12px] leading-relaxed text-muted">
        Peaks sit near multiples of Q / r{r ? ` = ${(Q / r).toLocaleString("en-US", { maximumFractionDigits: 1 })}` : ""}.
        {y !== null && <> The dashed line marks the sampled outcome y = {y.toLocaleString("en-US")}.</>} Bars show the maximum probability within each of {spectrum.length} bins.
      </p>
      <table className="mt-3 w-full max-w-md border-collapse text-left font-mono text-[12px]">
        <thead>
          <tr className="border-b border-line-strong text-muted">
            <th scope="col" className="py-1.5 font-normal">y</th>
            <th scope="col" className="py-1.5 font-normal">y / Q</th>
            <th scope="col" className="py-1.5 text-right font-normal">probability</th>
          </tr>
        </thead>
        <tbody>
          {peaks.slice(0, 6).map((p) => (
            <tr key={p.y} className={`border-b border-line ${p.y === y ? "text-warn" : ""}`}>
              <td className="py-1.5">{p.y.toLocaleString("en-US")}</td>
              <td className="py-1.5">{(p.y / Q).toFixed(5)}</td>
              <td className="py-1.5 text-right">{(p.probability * 100).toFixed(3)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
