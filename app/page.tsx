import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { FocusLink } from "@/components/home/FocusLink";
import { PeriodDemo } from "@/components/home/PeriodDemo";
import { QuantumField } from "@/components/home/QuantumField";
import { RadarPreview } from "@/components/home/RadarPreview";
import { ScanPreview } from "@/components/home/ScanPreview";
import { VaultDemo } from "@/components/home/VaultDemo";
import { ScanForm } from "@/components/scanner/ScanForm";
import { NetworkTag } from "@/components/ui/NetworkTag";

function Index({ n, name }: { n: string; name: string }) {
  return (
    <p className="flex items-center gap-3 font-mono text-[11.5px] uppercase tracking-[0.1em] text-muted">
      <span className="text-accent">{n}</span>
      <span className="h-px w-8 bg-line-strong" />
      {name}
    </p>
  );
}

function Open({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="group mt-7 inline-flex items-center gap-1.5 border-b border-line-strong pb-1 text-[14px] hover:border-fg">
      {children}
      <ArrowUpRight size={14} className="text-muted transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden="true" />
    </Link>
  );
}

const d = (ms: number) => ({ ["--delay" as string]: `${ms}ms` });

export default function Home() {
  return (
    <>
      {/* Hero */}
      <section className="overflow-hidden border-b border-line">
        <div className="wrap grid items-center gap-x-10 gap-y-12 py-14 md:py-20 lg:grid-cols-12 lg:py-24">
          <div className="lg:col-span-6 xl:col-span-6">
            <p className="caption q-enter" style={d(0)}>Quantum security infrastructure</p>
            <h1 className="display q-enter mt-6 text-[42px] sm:text-[56px] lg:text-[62px] xl:text-[74px]" style={d(60)}>
              Preparing crypto for the quantum era.
            </h1>
            <p className="q-enter mt-7 max-w-[50ch] text-[16px] leading-[1.65] text-muted md:text-[17px]" style={d(140)}>
              Analyze cryptographic exposure, explore quantum computing threats, and access post-quantum security tools through one unified intelligence platform.
            </p>
            <div className="q-enter mt-8 flex flex-wrap gap-2.5" style={d(220)}>
              <FocusLink targetId="hero-scan" className="btn-primary inline-flex h-11 items-center rounded-sm px-4.5 text-[14px]">Scan a wallet</FocusLink>
              <a href="#platform" className="btn-ghost inline-flex h-11 items-center rounded-sm px-4.5 text-[14px]">Explore the platform</a>
            </div>
            <div className="q-enter mt-10 max-w-[600px] border-t border-line pt-7" style={d(300)}>
              <ScanForm size="hero" inputId="hero-scan" />
            </div>
          </div>
          <div className="q-enter lg:col-span-6 xl:col-span-6" style={d(200)}>
            <QuantumField />
          </div>
        </div>
      </section>

      {/* Network strip */}
      <section aria-label="Supported networks" className="border-b border-line">
        <div className="wrap grid items-stretch md:grid-cols-[220px_1fr]">
          <p className="caption flex items-center py-5 md:border-r md:border-line">Supported networks</p>
          <ul className="grid grid-cols-1 divide-y divide-line border-t border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0 md:border-t-0">
            {([
              ["bitcoin", "ECDSA and Schnorr, secp256k1"],
              ["ethereum", "ECDSA, secp256k1"],
              ["solana", "Ed25519"],
            ] as const).map(([n, sig]) => (
              <li key={n} className="flex items-center justify-between gap-4 py-4 sm:px-6 sm:py-5 md:px-8">
                <NetworkTag network={n} />
                <span className="font-mono text-[11px] text-dim">{sig}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 01 QScan */}
      <section id="platform" className="scroll-mt-16 border-b border-line">
        <div className="wrap py-20 md:py-28">
          <div className="grid gap-x-10 gap-y-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Index n="01" name="QScan" />
              <h2 className="title mt-6 text-[34px] md:text-[44px]">Understand your wallet&apos;s cryptographic exposure.</h2>
            </div>
            <div className="lg:col-span-5 lg:col-start-8 lg:pt-11">
              <p className="text-[16px] leading-relaxed text-muted">
                QScan reads live chain data for any Bitcoin, Ethereum or Solana address and tells you whether its public key is already on-chain. Every classification comes with the evidence behind it, and none of them is a score.
              </p>
              <Open href="/scan">Open QScan</Open>
            </div>
          </div>
          <div className="mt-12 md:mt-16">
            <ScanPreview />
          </div>
        </div>
      </section>

      {/* 02 QBreak */}
      <section className="border-b border-line">
        <div className="wrap grid gap-x-10 gap-y-10 py-20 md:py-28 lg:grid-cols-12 lg:items-start">
          <div className="lg:order-2 lg:col-span-4 lg:col-start-9 lg:sticky lg:top-28">
            <Index n="02" name="QBreak" />
            <h2 className="title mt-6 text-[34px] md:text-[40px]">Explore how quantum algorithms change cryptography.</h2>
            <p className="mt-6 text-[16px] leading-relaxed text-muted">
              Factoring comes down to finding a period. Pick a base and watch the calculation: the classical sequence, the measurement peaks a quantum computer would produce, and the factors that fall out.
            </p>
            <p className="mt-4 text-[14px] leading-relaxed text-dim">The full simulator runs Shor&apos;s algorithm on numbers up to 10 bits and logs every step.</p>
            <Open href="/break">Open QBreak</Open>
          </div>
          <div className="lg:order-1 lg:col-span-7">
            <PeriodDemo />
          </div>
        </div>
      </section>

      {/* 03 QVault */}
      <section className="border-b border-line">
        <div className="wrap py-20 md:py-28">
          <div className="grid gap-x-10 gap-y-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-6">
              <Index n="03" name="QVault" />
              <h2 className="title mt-6 text-[34px] md:text-[44px]">Encryption for a post-quantum world.</h2>
            </div>
            <div className="lg:col-span-5 lg:col-start-8">
              <p className="text-[16px] leading-relaxed text-muted">
                Messages and files are encrypted in your browser with ML-KEM-768, a NIST post-quantum standard, and AES-256-GCM. Keys never leave the tab.
              </p>
              <Open href="/vault">Open QVault</Open>
            </div>
          </div>
          <div className="mt-12 md:mt-14">
            <VaultDemo />
          </div>
        </div>
      </section>

      {/* 04 QRadar */}
      <section className="border-b border-line">
        <div className="wrap py-20 md:py-28">
          <div className="grid gap-x-10 gap-y-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Index n="04" name="QRadar" />
              <h2 className="title mt-6 text-[34px] md:text-[44px]">Intelligence for an evolving quantum landscape.</h2>
            </div>
            <div className="lg:col-span-4 lg:col-start-9 lg:pt-11">
              <p className="text-[16px] leading-relaxed text-muted">
                A live feed from research archives, standards bodies and protocol developers, beside sourced milestones for each network. Every item links to where it was published.
              </p>
              <Open href="/radar">Open QRadar</Open>
            </div>
          </div>
          <div className="mt-12 md:mt-14">
            <RadarPreview />
          </div>
        </div>
      </section>

      {/* Why it matters */}
      <section aria-labelledby="why">
        <div className="wrap grid gap-x-10 gap-y-12 py-20 md:py-28 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="caption">Background</p>
            <h2 id="why" className="title mt-6 text-[30px] md:text-[36px]">Why quantum computing matters to crypto</h2>
            <p className="mt-6 text-[15px] leading-relaxed text-muted">
              No publicly known quantum computer can break the signatures that secure these networks today. The open question is how much is already exposed if one is built.
            </p>
            <Open href="/docs">Read the methodology</Open>
          </div>
          <dl className="grid gap-x-10 sm:grid-cols-2 lg:col-span-7 lg:col-start-6">
            {[
              ["Signatures are the weak point", "Bitcoin and Ethereum sign with ECDSA on secp256k1, Taproot with Schnorr, Solana with Ed25519. All rest on the elliptic-curve discrete logarithm problem, which Shor's algorithm solves efficiently on a sufficiently large fault-tolerant quantum computer."],
              ["Hashes hold up better", "Against SHA-256 and Keccak-256, the best known quantum attack is Grover's search, a quadratic speed-up, not an exponential one. A key hidden behind a hash is a much harder target than a published key."],
              ["Exposure is already on the ledger", "Blockchains are permanent. A public key revealed years ago stays revealed, so the set of exposed keys is being fixed now, long before any machine could use it."],
              ["Replacements exist, migration does not", "NIST finalised ML-KEM, ML-DSA and SLH-DSA in August 2024. Moving live networks and existing coins onto post-quantum signatures is an open engineering and governance problem."],
            ].map(([t, p]) => (
              <div key={t} className="border-t border-line py-6">
                <dt className="text-[16px]">{t}</dt>
                <dd className="mt-2.5 text-[14.5px] leading-relaxed text-muted">{p}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}
