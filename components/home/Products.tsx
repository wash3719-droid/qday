import Link from "next/link";

function State({ live }: { live: boolean }) {
  return (
    <span className={`flex items-center gap-1.5 font-mono text-[11px] ${live ? "text-ok" : "text-muted"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-ok" : "bg-dim"}`} />
      {live ? "Available" : "In development"}
    </span>
  );
}

function Head({ name, role, href, live }: { name: string; role: string; href: string; live: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <h3 className="text-[18px] font-medium tracking-tight">
          <Link href={href} className="hover:text-accent-hi">{name}</Link>
        </h3>
        <p className="mt-0.5 text-[13px] text-muted">{role}</p>
      </div>
      <State live={live} />
    </div>
  );
}

const CLASSES = [
  { c: "bg-warn", l: "Public Key Exposed", d: "Key is on-chain or encoded in the address" },
  { c: "bg-ok", l: "Public Key Not Observed", d: "No publication found in the data checked" },
  { c: "bg-accent", l: "Post-Quantum Protection Verified", d: "Only with verifiable evidence" },
  { c: "bg-dim", l: "Insufficient Data", d: "The data cannot settle it" },
  { c: "bg-dim", l: "Not Applicable", d: "Contract or program with no key" },
];

const SEGMENTS = [
  { l: "header", b: "8 bytes", w: "8%", c: "bg-line-strong" },
  { l: "ML-KEM-768 ciphertext", b: "1,088 bytes", w: "38%", c: "bg-accent" },
  { l: "salt and nonce", b: "32 + 12 bytes", w: "12%", c: "bg-accent-hi" },
  { l: "AES-256-GCM ciphertext", b: "length of input", w: "30%", c: "bg-muted" },
  { l: "tag", b: "16 bytes", w: "12%", c: "bg-dim" },
];

const SOURCES = ["NIST", "arXiv quant-ph", "IBM Research", "Google Research", "Bitcoin BIPs", "Delving Bitcoin", "Ethereum Research", "Ethereum Magicians", "Solana SIMDs", "The Quantum Insider", "Quantum Computing Report"];

export function Products() {
  return (
    <div className="grid gap-px overflow-hidden rounded-md border border-line bg-line lg:grid-cols-12">
      <section className="bg-bg p-6 md:p-8 lg:col-span-7">
        <Head name="QScan" role="Wallet exposure intelligence" href="/scan" live />
        <p className="mt-4 max-w-[52ch] text-[14px] text-muted">Reads an address on Bitcoin, Ethereum or Solana and reports one of five classifications, each with the evidence behind it.</p>
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {CLASSES.map((x) => (
            <li key={x.l} className="grid grid-cols-[10px_1fr] items-baseline gap-x-3 py-2.5 sm:grid-cols-[10px_260px_1fr]">
              <span className={`h-1.5 w-1.5 translate-y-[-2px] ${x.c}`} aria-hidden="true" />
              <span className="text-[13px]">{x.l}</span>
              <span className="col-start-2 text-[12px] text-muted sm:col-start-3">{x.d}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-bg p-6 md:p-8 lg:col-span-5">
        <Head name="QBreak" role="Quantum cryptography simulator" href="/break" live />
        <p className="mt-4 text-[14px] text-muted">Runs classical factoring and a labelled simulation of Shor&apos;s period finding on small numbers, step by step.</p>
        <pre className="mt-6 overflow-x-auto rounded-sm border border-line bg-panel p-4 font-mono text-[12px] leading-[1.75] text-muted" aria-label="Worked example of period finding for N equals 15">
<span className="text-dim"># worked example, not program output</span>{"\n"}
N = <span className="text-fg">15</span>   a = <span className="text-fg">7</span>{"\n"}
7^x mod 15  →  7, 4, 13, 1, 7, 4, …{"\n"}
period r = <span className="text-fg">4</span>{"\n"}
gcd(7^2 − 1, 15) = <span className="text-accent-hi">3</span>{"\n"}
gcd(7^2 + 1, 15) = <span className="text-accent-hi">5</span>
        </pre>
      </section>

      <section className="bg-bg p-6 md:p-8 lg:col-span-5">
        <Head name="QRadar" role="Quantum intelligence" href="/radar" live />
        <p className="mt-4 text-[14px] text-muted">A feed of quantum hardware, post-quantum cryptography and chain-readiness developments. Every item links to its original source.</p>
        <p className="caption mt-6">Sources</p>
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {SOURCES.map((s) => (
            <li key={s} className="rounded-xs border border-line px-2 py-1 text-[12px] text-muted">{s}</li>
          ))}
        </ul>
      </section>

      <section className="bg-bg p-6 md:p-8 lg:col-span-7">
        <Head name="QVault" role="Post-quantum encryption" href="/vault" live />
        <p className="mt-4 max-w-[56ch] text-[14px] text-muted">Encrypts messages and files in the browser: ML-KEM-768 agrees a key, AES-256-GCM encrypts the data. Nothing sensitive leaves your device.</p>
        <p className="caption mt-6">Encrypted package layout</p>
        <div className="mt-3 flex h-7 gap-px" aria-hidden="true">
          {SEGMENTS.map((s) => <span key={s.l} className={`${s.c} opacity-80`} style={{ width: s.w }} />)}
        </div>
        <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-[12px] sm:grid-cols-2">
          {SEGMENTS.map((s) => (
            <li key={s.l} className="flex items-center gap-2">
              <span className={`h-2 w-2 shrink-0 ${s.c}`} aria-hidden="true" />
              <span>{s.l}</span>
              <span className="font-mono text-muted">{s.b}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
