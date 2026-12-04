import Link from "next/link";
import { ExposureMatrix } from "@/components/home/ExposureMatrix";
import { Products } from "@/components/home/Products";
import { ScanForm } from "@/components/scanner/ScanForm";
import { NetworkTag } from "@/components/ui/NetworkTag";

export default function Home() {
  return (
    <>
      <section className="border-b border-line">
        <div className="wrap grid gap-12 py-14 md:py-20 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-14">
          <div>
            <p className="caption">Quantum security infrastructure</p>
            <h1 className="mt-5 max-w-[14ch] text-[38px] font-medium leading-[1.08] tracking-[-0.02em] md:text-[50px]">
              Preparing crypto for the quantum era.
            </h1>
            <p className="mt-5 max-w-[54ch] text-[16px] leading-relaxed text-muted">
              Analyze cryptographic exposure, explore quantum computing threats, and access post-quantum security tools through one unified intelligence platform.
            </p>
            <div className="mt-9">
              <ScanForm size="hero" />
            </div>
            <ul className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line pt-5" aria-label="Supported networks">
              <li><NetworkTag network="bitcoin" /></li>
              <li><NetworkTag network="ethereum" /></li>
              <li><NetworkTag network="solana" /></li>
            </ul>
          </div>
          <ExposureMatrix />
        </div>
      </section>

      <section className="wrap py-16 md:py-20" aria-labelledby="platform">
        <div className="mb-8 max-w-[60ch]">
          <h2 id="platform" className="text-[24px] font-medium tracking-tight">Four tools, one platform</h2>
          <p className="mt-2 text-[15px] text-muted">Each tool works on its own, with no account, wallet connection or token required.</p>
        </div>
        <Products />
      </section>

      <section className="border-t border-line" aria-labelledby="why">
        <div className="wrap grid gap-10 py-16 md:py-20 lg:grid-cols-[320px_1fr] lg:gap-16">
          <div>
            <h2 id="why" className="text-[24px] font-medium leading-tight tracking-tight">Why quantum computing matters to crypto</h2>
            <p className="mt-4 text-[14px] text-muted">
              No publicly known quantum computer can break the signatures that secure these networks today. The question is how much is already exposed if one is built.
            </p>
            <Link href="/docs" className="mt-5 inline-block text-[14px] text-accent-hi underline-offset-4 hover:underline">Read the methodology</Link>
          </div>
          <div className="grid gap-x-10 gap-y-9 sm:grid-cols-2">
            <div>
              <h3 className="text-[15px] font-medium">Signatures are the weak point</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">
                Bitcoin and Ethereum sign with ECDSA on secp256k1, Taproot with Schnorr, Solana with Ed25519. All rest on the elliptic-curve discrete logarithm problem, which Shor&apos;s algorithm solves efficiently on a sufficiently large fault-tolerant quantum computer.
              </p>
            </div>
            <div>
              <h3 className="text-[15px] font-medium">Hashes hold up better</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">
                Against hash functions such as SHA-256 and Keccak-256, the best known quantum attack is Grover&apos;s search, a quadratic speed-up rather than an exponential one. A key hidden behind a hash is a much harder target than a published key.
              </p>
            </div>
            <div>
              <h3 className="text-[15px] font-medium">Exposure is already on the ledger</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">
                Blockchains are permanent. A public key revealed years ago stays revealed, so the set of exposed keys is being fixed now, long before any machine could use it.
              </p>
            </div>
            <div>
              <h3 className="text-[15px] font-medium">Replacements exist, migration does not</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">
                NIST finalised its first post-quantum standards in August 2024: ML-KEM (FIPS 203), ML-DSA (FIPS 204) and SLH-DSA (FIPS 205). Moving live networks and existing coins onto them is an open engineering and governance problem.
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
