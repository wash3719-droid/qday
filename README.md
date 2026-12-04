# QuantDash

Preparing crypto for the quantum era. A quantum-security and intelligence platform for cryptocurrency.

> QuantDash is an unaudited educational and research platform. Its tools do not guarantee wallet security, predict the arrival of cryptographically relevant quantum computers, or provide financial advice.

## What is built

| Module | Route | What it does |
| --- | --- | --- |
| Homepage | `/` | Working scanner in the hero, product overview, education section |
| QScan | `/scan`, `/api/scan` | Live exposure analysis for Bitcoin, Ethereum and Solana. Reports as PDF, PNG, copied text, or a share on X |
| QBreak | `/break` | Trial division and a state-vector simulation of Shor's period finding, with a live event log |
| QVault | `/vault` | ML-KEM-768 + HKDF-SHA-256 + AES-256-GCM encryption of text and files, entirely in the browser |
| QRadar | `/radar`, `/api/radar` | Live feed from 11 public sources, plus sourced readiness profiles, hardware milestones and a timeline |
| Documentation | `/docs` | Methodology, architecture, data sources, limitations, privacy and security disclosures |
| Health | `/api/health` | Live probes of the upstream chain data sources, shown in the header |

## Setup

Requires Node.js 20.19 or newer.

```bash
npm install
cp .env.example .env.local   # optional, see below
npm run dev                  # http://localhost:3000
```

Other commands:

```bash
npm run build       # production build
npm start           # serve the production build
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm test            # unit tests (offline): addresses, classification, simulation, vault, feed parsing
npm run test:live   # integration tests against real mainnet data
LIVE=1 npx vitest run tests/radar.test.ts   # live feed retrieval
```

## Environment variables

Everything is optional. QScan runs with no keys. See `.env.example` for the full list.

| Variable | Purpose |
| --- | --- |
| `ETHERSCAN_API_KEY` | Use Etherscan for Ethereum transaction lists instead of keyless Blockscout. Recommended. |
| `ETHEREUM_RPC_URL` | Comma-separated RPC URLs tried before the public defaults. |
| `BLOCKSCOUT_API_URL` | Alternative Blockscout instance. |
| `HELIUS_API_KEY` | Use Helius for Solana RPC instead of the rate-limited public endpoint. Recommended. |
| `SOLANA_RPC_URL` | Full Solana RPC URL. Overrides `HELIUS_API_KEY`. |
| `BITCOIN_ESPLORA_URL` | Esplora-compatible API tried before mempool.space and blockstream.info. |
| `SCAN_RATE_LIMIT_PER_MINUTE` | Scans per IP per minute. Default 20. |
| `NEXT_PUBLIC_X_URL` | Official X profile. The nav link is hidden until this is set. |

All keys are read on the server only. Nothing secret is prefixed `NEXT_PUBLIC_`.

## How QScan works

1. `lib/validation/address.ts` detects the network from the address format and validates it (base58check, bech32/bech32m, EIP-55, 32-byte base58).
2. `lib/blockchain/<network>/` fetches live data and classifies it. Fetching and classification are separate, so classification is unit tested with fixtures.
3. `app/api/scan/route.ts` validates input with zod, applies a per-IP rate limit, and returns either a result or a typed error. Upstream failures return an error. No substitute data is ever returned.

Classification rules:

- **Bitcoin** (mempool.space, fallback Blockstream). P2PKH/P2WPKH: exposed once any output is spent; the revealed key is extracted and its HASH160 checked against the address. P2SH/P2WSH: exposed when a spend reveals a script containing public keys. P2TR: exposed by construction, because the address encodes the output key.
- **Ethereum** (public RPC + Etherscan or Blockscout). Contract code means Not Applicable. For EOAs, a nonce above zero means exposed; QScan then rebuilds one signed transaction, recovers the public key from its signature, and checks it against the address. EIP-7702 delegated accounts are treated as EOAs.
- **Solana** (JSON-RPC). Off-curve addresses and program-owned or executable accounts are Not Applicable. System-owned on-curve accounts are exposed by construction, because the address is the Ed25519 key.

"Post-Quantum Protection Verified" is defined but never assigned, because none of the three networks currently offers a verifiable post-quantum account type that QScan can check.

## How the other modules work

- **QBreak** (`lib/simulation/`). `classical.ts` does trial division and reports a mean time over repeated runs. `shor.ts` holds the 2^(2n)-amplitude state vector of the counting register, simulates measuring the work register, applies a radix-2 FFT as the quantum Fourier transform, samples an outcome, and recovers the period with continued fractions. Modular exponentiation is evaluated directly, not gate by gate. N is capped at 1,023. Every terminal line is an event emitted by this code.
- **QVault** (`lib/cryptography/vault.ts`). ML-KEM-768 from `@noble/post-quantum`, HKDF-SHA-256 and AES-256-GCM from Web Crypto. Each package uses a fresh encapsulation, salt and nonce. The versioned package format is documented at the top of that file and on `/docs#qvault`. Private keys live in React state only: no storage, no network.
- **QRadar** (`lib/intelligence/`). `sources.ts` lists the feeds, `feed.ts` fetches them with a 10-second timeout and a 20-minute per-source cache, parses RSS, Atom and one Discourse search API, assigns categories by keyword, and removes duplicates by canonical URL and title. A failed refresh serves the last good data marked stale, or marks the source unavailable. Only titles, links, dates and bylines are used. `milestones.ts` is hand-curated with a source link per entry and a review date.
- **Reports** (`lib/report/`). The PNG is drawn on a canvas and the PDF is built with jsPDF, both in the browser from the result on screen.

## Architecture

```
app/                    routes (App Router) and API handlers
  api/scan  api/radar  api/health
components/
  layout/  ui/  home/  scanner/  simulator/  vault/  radar/  charts/
lib/
  blockchain/{bitcoin,ethereum,solana}/   providers and classification
  simulation/     QBreak maths, trial division, Shor simulation
  cryptography/   QVault
  intelligence/   QRadar sources, feed pipeline, curated milestones
  report/         PDF, PNG and text reports
  validation/     address parsing
  cache/          in-memory TTL cache
  http.ts         fetch with timeout, one retry on 5xx, typed errors
  rate-limit.ts   per-IP fixed-window limiter
  health.ts       upstream probes for the status indicator
types/            shared TypeScript types
tests/            vitest unit and live tests
```

Stack: Next.js 16 (App Router, Cache Components), TypeScript, Tailwind CSS 4, Recharts, lucide-react, Framer Motion, viem, @noble/curves, @noble/hashes, @noble/post-quantum, @scure/base, jsPDF, fast-xml-parser, zod. Fonts (Geist and Geist Mono) are self-hosted through Fontsource, so the browser makes no third-party requests.

Framer Motion is used sparingly (result and error reveals); most motion is CSS, and the hero visualization is a Canvas 2D animation in `components/home/QuantumField.tsx`. Design tokens live in `app/globals.css`.

`/api/scan?stream=1` returns NDJSON: one line as each server stage completes, then the result. The scan step list in the UI is driven by those events.

Security headers (CSP, HSTS, frame denial, nosniff, referrer and permissions policies) are set in `next.config.ts`.

## Deployment

**Vercel**

1. Push the project to a Git repository and import it at vercel.com/new.
2. Add any environment variables from `.env.example` under Project Settings, Environment Variables.
3. Deploy. No build settings need changing.

**Any Node host**

```bash
npm ci && npm run build && npm start
```

Put it behind a proxy that sets `x-forwarded-for`, which the rate limiter uses.

## Known limitations

- Rate limiting and caching are in memory and per server instance. On serverless or multi-instance hosting, each instance keeps its own counters. Use a shared store such as Redis before relying on the limits.
- The CSP allows inline scripts and styles, which Next.js needs without a nonce setup.
- Transaction history is a recent window (Bitcoin and Solana 100, Ethereum 50). Each result says when history is partial.
- Ethereum is mainnet only. A key exposed on another EVM chain or by an off-chain signature is not detected.
- Bitcoin P2PK outputs have no address and are not covered. Only standard public-key pushes are recognised in revealed scripts.
- Solana history has no direction or amount, and the public RPC is heavily rate limited.
- The Etherscan code path follows the documented API but has not been exercised with a real key. The keyless Blockscout path has.
- QBreak is a teaching model limited to 10-bit numbers, with no noise or error correction.
- QVault has no sender authentication and no forward secrecy, exported private keys are not password-protected, and files are limited to 64 MB. Browser-delivered cryptography depends on the server and the device.
- QRadar depends on third-party feeds. Two sources (Bitcoin BIPs and Solana SIMD commits) are keyword-filtered and often return nothing. Curated milestones go out of date and need manual review.
- PDF reports use built-in Latin-1 fonts.
- Network identifiers are ticker monograms. Official network logos are not bundled.
- The platform has not been independently audited.
