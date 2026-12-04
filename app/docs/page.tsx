import type { Metadata } from "next";
import Link from "next/link";
import { DISCLAIMER } from "@/components/layout/SiteFooter";
import { SOURCES } from "@/lib/intelligence/sources";

export const metadata: Metadata = { title: "Documentation" };

const SECTIONS = [
  { id: "what", t: "What QuantDash is" },
  { id: "fundamentals", t: "Quantum fundamentals" },
  { id: "shor", t: "Shor's algorithm" },
  { id: "classifications", t: "QScan classifications" },
  { id: "networks", t: "Supported networks" },
  { id: "qbreak", t: "How QBreak works" },
  { id: "qvault", t: "QVault architecture" },
  { id: "sources", t: "Data sources" },
  { id: "limitations", t: "Limitations" },
  { id: "privacy", t: "Privacy" },
  { id: "security", t: "Security disclosures" },
];

function H({ id, children }: { id: string; children: React.ReactNode }) {
  return <h2 id={id} className="scroll-mt-20 border-t border-line pt-8 text-[20px] font-medium tracking-tight text-fg">{children}</h2>;
}
function List({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="space-y-3">
      {items.map((l, i) => (
        <li key={i} className="flex gap-3 text-[14px]"><span className="mt-[12px] h-px w-3 shrink-0 bg-line-strong" /><span>{l}</span></li>
      ))}
    </ul>
  );
}
const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="text-accent-hi underline-offset-4 hover:underline">{children}</a>
);

export default function Page() {
  return (
    <div className="wrap grid gap-10 py-10 md:py-14 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-16">
      <nav aria-label="Documentation sections" className="lg:sticky lg:top-24 lg:self-start">
        <p className="caption">Documentation</p>
        <ul className="mt-4 space-y-2 text-[13px]">
          {SECTIONS.map((s) => (
            <li key={s.id}><a href={`#${s.id}`} className="text-muted hover:text-fg">{s.t}</a></li>
          ))}
        </ul>
      </nav>

      <div className="max-w-[70ch] space-y-8 text-[15px] leading-relaxed text-muted [&_code]:font-mono [&_code]:text-[13px] [&_code]:text-fg [&_strong]:font-medium [&_strong]:text-fg">
        <div>
          <h1 className="text-[30px] font-medium leading-tight tracking-tight text-fg">Documentation</h1>
          <p className="mt-4 rounded-sm border border-line-strong bg-panel p-4 text-[14px] text-fg">{DISCLAIMER}</p>
        </div>

        <H id="what">What QuantDash is</H>
        <p>QuantDash is a set of four tools for understanding how quantum computing relates to cryptocurrency security.</p>
        <List items={[
          <><strong><Link href="/scan" className="hover:text-accent-hi">QScan</Link></strong> checks whether the public key behind a Bitcoin, Ethereum or Solana address has already been published.</>,
          <><strong><Link href="/break" className="hover:text-accent-hi">QBreak</Link></strong> runs classical factoring and a simulation of Shor&apos;s algorithm on small numbers.</>,
          <><strong><Link href="/vault" className="hover:text-accent-hi">QVault</Link></strong> encrypts messages and files in the browser with a post-quantum key exchange.</>,
          <><strong><Link href="/radar" className="hover:text-accent-hi">QRadar</Link></strong> collects sourced developments in quantum computing and post-quantum cryptography.</>,
        ]} />
        <p>None of them needs an account, a wallet connection, a signature, a deposit or a token.</p>

        <H id="fundamentals">Quantum fundamentals</H>
        <p>A classical bit is 0 or 1. A <strong>qubit</strong> can be in a superposition of both, described by two complex numbers called amplitudes. A register of n qubits is described by 2ⁿ amplitudes at once. Quantum gates change those amplitudes, and a measurement returns a single ordinary bit string with probability given by the squared size of its amplitude.</p>
        <p>The useful trick is <strong>interference</strong>. An algorithm arranges for the amplitudes of wrong answers to cancel and those of right answers to reinforce, so a measurement is likely to return something informative. This works only for problems with the right mathematical structure. Quantum computers are not faster at everything.</p>
        <p>Two algorithms matter for cryptography. <strong>Shor&apos;s algorithm</strong> finds periods, which breaks RSA and elliptic-curve schemes outright. <strong>Grover&apos;s algorithm</strong> speeds up unstructured search quadratically, which weakens hash functions and symmetric ciphers but does not break them at current sizes.</p>
        <p><strong>Physical and logical qubits.</strong> Real qubits are noisy. Long computations need quantum error correction, which combines many physical qubits into one more reliable logical qubit. Headline qubit counts are usually physical. Attacks on cryptography are costed in logical qubits, or in the much larger number of physical qubits needed to build them.</p>

        <H id="shor">Shor&apos;s algorithm</H>
        <p>To factor N, choose a number a that shares no factor with N and look at the sequence a⁰, a¹, a², … modulo N. It repeats with some period r. If r is even and a^(r/2) is not −1 modulo N, then gcd(a^(r/2) − 1, N) and gcd(a^(r/2) + 1, N) are factors of N.</p>
        <p>Everything except finding r is easy on a classical computer. The quantum part prepares a superposition over many exponents x, computes a^x mod N on all of them, and applies a quantum Fourier transform. The transform concentrates probability on values close to multiples of Q / r, where Q is the size of the register. Measuring gives one such value, and continued fractions recover r from it.</p>
        <p>The same period-finding idea solves the <strong>elliptic-curve discrete logarithm problem</strong>: given a public key, find the private key. That is the version relevant to Bitcoin, Ethereum and Solana, and it is why a published public key matters.</p>
        <p>No publicly known machine can run Shor&apos;s algorithm at cryptographic sizes. Published estimates for RSA-2048 have fallen from about 20 million noisy qubits (<A href="https://arxiv.org/abs/1905.09749">Gidney and Ekerå, 2019</A>) to under one million (<A href="https://arxiv.org/abs/2505.15917">Gidney, 2025</A>). QuantDash does not predict when such a machine will exist.</p>

        <H id="classifications">QScan classifications</H>
        <p>QScan does not produce a risk score. It reports one of five classifications and shows the data that supports it.</p>
        <dl className="divide-y divide-line border-y border-line">
          {[
            ["Public Key Exposed", "The public key is on-chain or is encoded in the address. On Bitcoin this means a spend from a hashed address, or any Taproot address. On Ethereum it means the account nonce is above zero. On Solana it means the address is an ordinary wallet."],
            ["Public Key Not Observed", "QScan found no publication of the key in the data it checked. This is a statement about that data, not a guarantee."],
            ["Post-Quantum Protection Verified", "Reserved for addresses with verifiable post-quantum signatures. QScan does not currently assign it on Bitcoin, Ethereum or Solana."],
            ["Insufficient Data", "The retrieved data cannot settle the question, for example a script spend with no recognisable keys, or a Solana address with no account."],
            ["Not Applicable", "The address is a smart contract, a program, a program-derived address or a program-owned data account, and has no key of its own."],
          ].map(([k, v]) => (
            <div key={k} className="grid gap-1 py-3.5 sm:grid-cols-[230px_1fr] sm:gap-6">
              <dt className="text-[14px] text-fg">{k}</dt>
              <dd className="text-[14px]">{v}</dd>
            </div>
          ))}
        </dl>
        <p><strong>Exposure is not exploitability.</strong> Deriving a private key from a public key would take a fault-tolerant quantum computer at a scale that has not been publicly demonstrated. QScan describes what such a machine could start from.</p>
        <p>Where it can, QScan checks evidence itself. For Bitcoin key-hash addresses it hashes the revealed key and compares it with the address. For Ethereum it rebuilds a signed transaction, recovers the public key from the signature, and confirms the key hashes to the address.</p>
        <p>Reports can be downloaded as PDF or PNG, copied as text, or shared on X. They are generated in the browser from the result on screen.</p>

        <H id="networks">Supported networks</H>
        <p><strong>Bitcoin mainnet.</strong> P2PKH, P2SH, P2WPKH, P2WSH and P2TR addresses. Testnet and other networks are rejected.</p>
        <p><strong>Ethereum mainnet.</strong> Externally owned accounts, accounts with EIP-7702 delegation, and smart contracts. Mixed-case addresses must pass the EIP-55 checksum.</p>
        <p><strong>Solana mainnet-beta.</strong> System accounts (wallets), programs, program-derived addresses and program-owned data accounts such as token mints.</p>

        <H id="qbreak">How QBreak works</H>
        <p>QBreak generates a small number N as the product of two random primes, or accepts one you enter, and factors it in your browser.</p>
        <p><strong>Trial division</strong> tests 2 and then odd candidates up to √N. Small inputs finish faster than a browser timer can resolve, so QBreak repeats the run until at least 8 ms has passed and reports the mean.</p>
        <p><strong>The Shor simulation</strong> keeps the full state vector of the counting register: 2^(2n) complex amplitudes for an n-bit N. It simulates measuring the work register, applies a Fourier transform to the amplitudes, samples a measurement from the resulting probabilities, and runs the standard continued-fraction and gcd post-processing. It retries with a new measurement or a new base when a run fails, as a real run would.</p>
        <List items={[
          "The modular exponentiation is computed as ordinary arithmetic, not as a gate-level circuit.",
          "No noise or error correction is modelled.",
          "N is limited to 1,023 (10 bits), because memory grows as 2^(2n). Larger values run trial division only.",
          "Reported times are measured classical times on your device. Simulator time is not quantum run time, and the comparison does not demonstrate quantum speed-up.",
        ]} />
        <p>QBreak works only on values created on the page. It cannot recover real private keys.</p>

        <H id="qvault">QVault architecture</H>
        <p>QVault is hybrid public-key encryption built from standard parts, all running in the browser.</p>
        <List items={[
          <><strong>Key encapsulation:</strong> ML-KEM-768 (NIST FIPS 203) from the <code>@noble/post-quantum</code> library. Public keys are 1,184 bytes, private keys 2,400 bytes.</>,
          <><strong>Key derivation:</strong> HKDF-SHA-256 through the Web Crypto API, with a random 32-byte salt and the info string <code>QDAY-VAULT v1 ML-KEM-768 AES-256-GCM</code>.</>,
          <><strong>Encryption:</strong> AES-256-GCM through the Web Crypto API, with a random 12-byte nonce and a 128-bit tag. The 1,140-byte header is authenticated as additional data.</>,
          <><strong>Randomness:</strong> <code>crypto.getRandomValues</code>.</>,
        ]} />
        <p>Every package uses a fresh encapsulation, so an AES key is never used with more than one nonce. A wrong private key or any change to a package fails authentication, and nothing is decrypted. ML-KEM rejects a wrong key implicitly, so QVault cannot tell those two cases apart.</p>
        <p>The format identifiers below keep the original name of the platform, QDAY, so that existing packages stay readable.</p>
        <p><strong>Package format v1.</strong> <code>&quot;QDAY&quot;</code> (4 bytes), version (1), suite (1), reserved (2), ML-KEM ciphertext (1,088), salt (32), nonce (12), then ciphertext and tag. The plaintext is a 4-byte big-endian length, JSON metadata, then the content. Text messages are the same bytes, base64-encoded between <code>-----BEGIN QDAY VAULT MESSAGE-----</code> and the matching END line. Key files are JSON with <code>format</code>, <code>version</code>, <code>type</code>, <code>algorithm</code> and a base64 <code>key</code>.</p>
        <p>QVault provides confidentiality and integrity. It does not sign packages, so it does not prove who sent one, and it has no forward secrecy. Exported private key files are not password-protected.</p>

        <H id="sources">Data sources</H>
        <p><strong>QScan.</strong> Bitcoin: the mempool.space Esplora API, with Blockstream&apos;s as a fallback. Ethereum: public JSON-RPC nodes for balance, code and nonce; Etherscan for transaction lists when a key is configured, otherwise Blockscout. Solana: a JSON-RPC node, either the public endpoint or a configured provider. Results are cached for 60 seconds. If a source fails, QScan reports the failure and shows no result.</p>
        <p><strong>QRadar feed.</strong> The server reads public RSS and Atom feeds and one public forum search API, caches each for 20 minutes, removes duplicates by link and title, and shows titles, links, dates and bylines only. Categories are assigned by keyword rules on the title. If a refresh fails, the previous data is shown and marked stale; if there is none, the source is marked unavailable.</p>
        <ul className="divide-y divide-line border-y border-line">
          {SOURCES.map((s) => (
            <li key={s.id} className="grid gap-1 py-3 sm:grid-cols-[210px_1fr] sm:gap-6">
              <A href={s.homepage}>{s.name}</A>
              <span className="text-[14px]">{s.scope}</span>
            </li>
          ))}
        </ul>
        <p><strong>QRadar milestones.</strong> The readiness profiles, hardware table and timeline are curated by hand from the sources linked beside each entry, and carry a review date. They are not updated automatically.</p>

        <H id="limitations">Limitations</H>
        <List items={[
          "QScan retrieves a recent window of transactions (up to 100 on Bitcoin and Solana, 50 on Ethereum), not full history. Classifications use full-index counts or chain state where available, and each result states when history is partial.",
          "A key can be published outside the chain being scanned: on another EVM chain, in a signed message, or through wallet software. QScan cannot see those.",
          "Bitcoin outputs paid directly to a public key (P2PK) have no address and are not covered. Only standard public-key pushes are recognised in revealed scripts.",
          "QBreak is a teaching model limited to 10-bit numbers. It says nothing about how long a real attack would take.",
          "QVault runs in a browser, with the limits described under security disclosures.",
          "QRadar depends on third-party feeds and inherits their errors and delays. Keyword categories can be wrong. Curated milestones can be out of date.",
          "QuantDash depends on third-party data providers and inherits their rate limits and outages.",
          "Rate limiting and caching are held in server memory and are per instance.",
        ]} />

        <H id="privacy">Privacy</H>
        <List items={[
          "QuantDash has no accounts, cookies, analytics or third-party scripts. Fonts are served from the same site.",
          "QScan: the address you scan is sent to the QuantDash server, which queries data providers on your behalf. Those providers see the server, not your browser. Scan history is not stored; results sit in a 60-second memory cache.",
          "QBreak and QVault run entirely in your browser. Keys, messages and files are not transmitted, and private keys are not written to browser storage.",
          "QRadar requests the same feed for everyone and sends no user data to the sources.",
          "Sharing a scan on X opens x.com with a link that contains the scanned address. Nothing is sent until you post.",
          "The hosting provider may keep standard request logs, which can include IP addresses and the address in a scan request.",
        ]} />

        <H id="security">Security disclosures</H>
        <List items={[
          <><strong>Unaudited.</strong> No part of QuantDash has been independently audited, including QVault and its use of cryptographic libraries.</>,
          <><strong>Browser cryptography.</strong> QVault&apos;s code is delivered by the server on each visit, so its security depends on that delivery and on the device. Extensions and malware can read page memory, and JavaScript cannot guarantee that secrets are erased from memory.</>,
          <><strong>Content security policy.</strong> The site restricts scripts, connections and frames to its own origin, but allows inline scripts and styles, which the framework requires in this configuration.</>,
          <><strong>Not a guarantee.</strong> QVault is not unbreakable and is not guaranteed to resist future quantum or classical attacks. QScan does not certify that any wallet is safe.</>,
          <><strong>Token.</strong> No token is required to use any tool, and this site publishes no price, contract address or listing information for one.</>,
        ]} />
        <p className="rounded-sm border border-line-strong bg-panel p-4 text-[14px] text-fg">{DISCLAIMER}</p>
      </div>
    </div>
  );
}
