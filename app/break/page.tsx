import type { Metadata } from "next";
import { Simulator } from "@/components/simulator/Simulator";

export const metadata: Metadata = {
  title: "QBreak",
  description: "An educational simulation of classical factoring and Shor's period-finding algorithm on small numbers.",
};

const NOTES = [
  {
    t: "Why a period reveals the factors",
    p: [
      "Pick a number a that shares no factor with N. The sequence a⁰, a¹, a², … taken modulo N repeats with some period r, so aʳ ≡ 1 (mod N).",
      "If r is even, aʳ − 1 = (a^(r/2) − 1)(a^(r/2) + 1) is a multiple of N. Unless a^(r/2) ≡ −1, each bracket shares a non-trivial factor with N, and a greatest common divisor extracts it. Finding r is the hard part classically, and it is the part a quantum computer does efficiently.",
    ],
  },
  {
    t: "What this page simulates, and what it does not",
    p: [
      "QBreak holds the full state vector of the counting register in memory, 2^(2n) complex amplitudes for an n-bit N. It simulates the measurement of the work register, applies a real Fourier transform to those amplitudes, and samples a measurement outcome from the resulting probabilities. Continued fractions and the final gcd steps are the same classical post-processing a real run would use.",
      "The modular exponentiation is computed directly as a^x mod N instead of as a circuit of quantum gates. No noise, gate errors or error correction are modelled.",
    ],
  },
  {
    t: "Simulation versus quantum hardware",
    p: [
      "A simulator stores every amplitude explicitly, so its memory doubles with each added qubit. That is why this page stops at 10-bit numbers. A quantum computer would hold the same state in 2n counting qubits plus a work register, without writing the amplitudes down.",
      "Real hardware faces the opposite problem: qubits are noisy, and long computations need error correction that spends many physical qubits on each reliable logical qubit. Published estimates for factoring a 2048-bit RSA number have fallen from about 20 million noisy qubits (Gidney and Ekerå, 2019) to under one million (Gidney, 2025). Machines of that size and quality have not been built.",
    ],
  },
  {
    t: "How this relates to cryptocurrency",
    p: [
      "Bitcoin, Ethereum and Solana do not use RSA. Their signatures rely on the elliptic-curve discrete logarithm problem, which a variant of Shor's algorithm also solves by period finding. Factoring is shown here because it is the clearest way to see the method.",
      "QBreak works only on small teaching values generated on this page. It does not target wallets, and nothing here can recover a real private key.",
    ],
  },
];

export default function Page() {
  return (
    <div className="wrap py-10 md:py-14">
      <p className="caption">Quantum cryptography simulator</p>
      <h1 className="mt-3 text-[30px] font-medium leading-tight tracking-tight">QBreak</h1>
      <p className="mt-3 max-w-[66ch] text-[15px] text-muted">
        Factor a small number two ways: by classical trial division, and with a simulation of Shor&apos;s period-finding algorithm. Everything runs in your browser and every log line comes from the code as it executes.
      </p>
      <div className="mt-8">
        <Simulator />
      </div>
      <section className="mt-14 grid gap-x-12 gap-y-9 border-t border-line pt-10 md:grid-cols-2" aria-label="Explanations">
        {NOTES.map((s) => (
          <div key={s.t}>
            <h2 className="text-[16px] font-medium">{s.t}</h2>
            <div className="prose-q mt-3 text-[14px] leading-relaxed text-muted">
              {s.p.map((x) => <p key={x}>{x}</p>)}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
