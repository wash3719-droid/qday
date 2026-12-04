import type { RadarCategory } from "@/types/radar";

export interface SourceDef {
  id: string;
  name: string;
  homepage: string;
  url: string;
  kind: "rss" | "atom" | "discourse-search";
  scope: string;
  /** Categories every item from this source receives. */
  base: RadarCategory[];
  /** Keep only items whose title matches. Sources that are already topic-specific omit this. */
  filter?: RegExp;
  limit: number;
}

const QUANTUM = /quantum|qubit|post-quantum|\bPQC\b/i;

/** Every source is a public feed or API offered by the publisher. Only titles, links, dates and bylines are used. */
export const SOURCES: SourceDef[] = [
  {
    id: "arxiv",
    name: "arXiv quant-ph",
    homepage: "https://arxiv.org/list/quant-ph/new",
    url: "https://export.arxiv.org/api/query?search_query=cat:quant-ph+AND+%28abs:%22post-quantum%22+OR+abs:%22Shor%22+OR+abs:%22elliptic+curve%22+OR+abs:%22fault-tolerant%22+OR+abs:%22logical+qubit%22%29&sortBy=submittedDate&sortOrder=descending&max_results=30",
    kind: "atom",
    scope: "New quant-ph preprints mentioning Shor's algorithm, fault tolerance, logical qubits, elliptic curves or post-quantum cryptography.",
    base: ["research"],
    limit: 30,
  },
  {
    id: "nist",
    name: "NIST News",
    homepage: "https://www.nist.gov/news-events/news",
    url: "https://www.nist.gov/news-events/news/rss.xml",
    kind: "rss",
    scope: "NIST news items about quantum science or cryptography.",
    base: ["industry"],
    filter: /quantum|cryptograph|encryption|\bPQC\b/i,
    limit: 20,
  },
  {
    id: "google-research",
    name: "Google Research",
    homepage: "https://research.google/blog/",
    url: "https://research.google/blog/rss/",
    kind: "rss",
    scope: "Google Research blog posts about quantum computing, including Google Quantum AI.",
    base: ["research"],
    filter: QUANTUM,
    limit: 20,
  },
  {
    id: "ibm-research",
    name: "IBM Research",
    homepage: "https://research.ibm.com/blog",
    url: "https://research.ibm.com/rss",
    kind: "rss",
    scope: "IBM Research posts about quantum computing, including IBM Quantum.",
    base: ["research"],
    filter: QUANTUM,
    limit: 20,
  },
  {
    id: "bitcoin-bips",
    name: "Bitcoin BIPs repository",
    homepage: "https://github.com/bitcoin/bips",
    url: "https://github.com/bitcoin/bips/commits/master.atom",
    kind: "atom",
    scope: "Commits to bitcoin/bips that mention quantum resistance, BIP 360 or BIP 361.",
    base: ["bitcoin"],
    filter: /quantum|\b36[01]\b|P2MR|P2QRH|merkle.?root/i,
    limit: 20,
  },
  {
    id: "delving-bitcoin",
    name: "Delving Bitcoin",
    homepage: "https://delvingbitcoin.org",
    url: "https://delvingbitcoin.org/search.json?q=quantum%20order:latest",
    kind: "discourse-search",
    scope: "Recent Bitcoin developer forum topics matching \"quantum\".",
    base: ["bitcoin"],
    limit: 20,
  },
  {
    id: "ethresearch",
    name: "Ethereum Research",
    homepage: "https://ethresear.ch/tag/post-quantum",
    url: "https://ethresear.ch/tag/post-quantum.rss",
    kind: "rss",
    scope: "ethresear.ch topics tagged post-quantum.",
    base: ["ethereum"],
    limit: 20,
  },
  {
    id: "eth-magicians",
    name: "Ethereum Magicians",
    homepage: "https://ethereum-magicians.org/tag/post-quantum",
    url: "https://ethereum-magicians.org/tag/post-quantum.rss",
    kind: "rss",
    scope: "Ethereum Magicians topics tagged post-quantum, including EIP discussions.",
    base: ["ethereum"],
    limit: 20,
  },
  {
    id: "solana-simd",
    name: "Solana Improvement Documents",
    homepage: "https://github.com/solana-foundation/solana-improvement-documents",
    url: "https://github.com/solana-foundation/solana-improvement-documents/commits/main.atom",
    kind: "atom",
    scope: "Commits to the SIMD repository that mention quantum resistance or post-quantum signatures.",
    base: ["solana"],
    filter: /quantum|falcon|winternitz|\bPQ\b|hash-based/i,
    limit: 20,
  },
  {
    id: "quantum-insider",
    name: "The Quantum Insider",
    homepage: "https://thequantuminsider.com",
    url: "https://thequantuminsider.com/feed/",
    kind: "rss",
    scope: "Quantum industry news.",
    base: ["industry"],
    limit: 25,
  },
  {
    id: "qcr",
    name: "Quantum Computing Report",
    homepage: "https://quantumcomputingreport.com",
    url: "https://quantumcomputingreport.com/feed/",
    kind: "rss",
    scope: "Quantum industry news.",
    base: ["industry"],
    limit: 25,
  },
];

/** Keyword rules that add categories based on the title. Deliberately simple and documented. */
export const CATEGORY_RULES: { category: RadarCategory; pattern: RegExp }[] = [
  { category: "bitcoin", pattern: /bitcoin|\bBTC\b|\bBIP[- ]?\d+/i },
  { category: "ethereum", pattern: /ethereum|\bEIP[- ]?\d+|\bETH\b/i },
  { category: "solana", pattern: /solana|\bSIMD\b/i },
  { category: "pqc", pattern: /post-quantum|\bPQC\b|quantum[- ](safe|resistan)|ML-KEM|ML-DSA|SLH-DSA|Kyber|Dilithium|Falcon|SPHINCS|lattice-based|hash-based sign|\bHQC\b|Winternitz/i },
  { category: "hardware", pattern: /qubit|processor|\bchip\b|error[- ]correct|fault[- ]toleran|trapped[- ]ion|superconduct|neutral[- ]atom|photonic|\bQPU\b|cryogenic/i },
  { category: "blockchain", pattern: /blockchain|cryptocurrenc|\bcrypto\b|wallet|ledger|\bECDSA\b|secp256k1|elliptic curve/i },
];
