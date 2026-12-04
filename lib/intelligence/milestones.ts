/**
 * Curated, sourced milestones. Every entry links to a primary or named source.
 * These are documented events and statuses, not scores. Reviewed on REVIEWED_ON;
 * newer developments appear in the live feed.
 */
export const REVIEWED_ON = "2026-12-04";

export interface SourceLink { label: string; url: string }

export interface HardwareMilestone {
  date: string;
  organisation: string;
  system: string;
  /** Physical qubits on the device, as reported. */
  physical: string;
  /** Error-corrected logical qubits demonstrated, as reported. */
  logical: string;
  note: string;
  source: SourceLink;
}

export const HARDWARE: HardwareMilestone[] = [
  {
    date: "2019-10",
    organisation: "Google",
    system: "Sycamore",
    physical: "53",
    logical: "None",
    note: "Random-circuit sampling experiment on a superconducting processor. No error correction.",
    source: { label: "Nature 574, 505 (2019)", url: "https://www.nature.com/articles/s41586-019-1666-5" },
  },
  {
    date: "2023-12",
    organisation: "IBM",
    system: "Condor",
    physical: "1,121",
    logical: "None",
    note: "Superconducting processor announced alongside IBM Quantum System Two. A scale milestone for physical qubits.",
    source: { label: "IBM Quantum blog", url: "https://www.ibm.com/quantum/blog/quantum-roadmap-2033" },
  },
  {
    date: "2023-12",
    organisation: "Harvard, MIT, QuEra",
    system: "Reconfigurable atom array",
    physical: "280",
    logical: "Up to 48",
    note: "Logical operations on up to 48 encoded qubits using neutral atoms. Codes were small and not yet below break-even for general computation.",
    source: { label: "Nature 626, 58 (2024)", url: "https://www.nature.com/articles/s41586-023-06927-3" },
  },
  {
    date: "2024-12",
    organisation: "Google",
    system: "Willow",
    physical: "105",
    logical: "1 (memory)",
    note: "Surface-code memory operating below the error-correction threshold: logical error fell as code distance grew to 7.",
    source: { label: "Nature 638, 920 (2025)", url: "https://www.nature.com/articles/s41586-024-08449-y" },
  },
];

export interface TimelineEntry {
  date: string;
  kind: "estimate" | "standard" | "hardware" | "protocol";
  title: string;
  detail: string;
  source: SourceLink;
}

export const TIMELINE: TimelineEntry[] = [
  {
    date: "2019-05",
    kind: "estimate",
    title: "RSA-2048 estimated at 20 million noisy qubits",
    detail: "Gidney and Ekerå estimate factoring a 2048-bit RSA integer in about 8 hours with 20 million physical qubits.",
    source: { label: "arXiv:1905.09749", url: "https://arxiv.org/abs/1905.09749" },
  },
  {
    date: "2019-10",
    kind: "hardware",
    title: "53-qubit random-circuit sampling",
    detail: "Google reports a sampling task on Sycamore beyond the reach of classical simulation at the time.",
    source: { label: "Nature", url: "https://www.nature.com/articles/s41586-019-1666-5" },
  },
  {
    date: "2023-12",
    kind: "hardware",
    title: "48 logical qubits on neutral atoms",
    detail: "A Harvard-led team runs logical circuits on up to 48 encoded qubits.",
    source: { label: "Nature", url: "https://www.nature.com/articles/s41586-023-06927-3" },
  },
  {
    date: "2024-03",
    kind: "protocol",
    title: "Ethereum quantum-emergency recovery fork described",
    detail: "Vitalik Buterin outlines how a hard fork could let most users recover funds if quantum attacks appeared suddenly.",
    source: { label: "ethresear.ch", url: "https://ethresear.ch/t/how-to-hard-fork-to-save-most-users-funds-in-a-quantum-emergency/18901" },
  },
  {
    date: "2024-08",
    kind: "standard",
    title: "NIST finalises FIPS 203, 204 and 205",
    detail: "ML-KEM, ML-DSA and SLH-DSA become the first finalised post-quantum standards.",
    source: { label: "NIST", url: "https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards" },
  },
  {
    date: "2024-11",
    kind: "standard",
    title: "NIST drafts a transition timeline (IR 8547)",
    detail: "Initial public draft proposing to deprecate quantum-vulnerable public-key algorithms after 2030 and disallow them after 2035.",
    source: { label: "NIST CSRC", url: "https://csrc.nist.gov/pubs/ir/8547/ipd" },
  },
  {
    date: "2024-12",
    kind: "hardware",
    title: "Error correction below threshold",
    detail: "Google's Willow processor shows logical error decreasing as the surface code grows.",
    source: { label: "Nature", url: "https://www.nature.com/articles/s41586-024-08449-y" },
  },
  {
    date: "2025-03",
    kind: "standard",
    title: "NIST selects HQC",
    detail: "HQC is chosen as a fifth algorithm, a code-based backup to ML-KEM for key establishment.",
    source: { label: "NIST", url: "https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption" },
  },
  {
    date: "2025-05",
    kind: "estimate",
    title: "RSA-2048 estimate falls below one million noisy qubits",
    detail: "Gidney revises the estimate to under a million physical qubits and less than a week of run time.",
    source: { label: "arXiv:2505.15917", url: "https://arxiv.org/abs/2505.15917" },
  },
  {
    date: "2026-02",
    kind: "protocol",
    title: "BIP 360 merged into the Bitcoin BIPs repository",
    detail: "Pay-to-Merkle-Root (P2MR) is published as a draft BIP. Merging records the proposal; it is not activation.",
    source: { label: "bitcoin/bips", url: "https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki" },
  },
];

export type ReadinessStatus = "Research" | "Draft proposal" | "Opt-in tool" | "Testnet" | "Planning target" | "Organisation";

export interface ReadinessEntry {
  date: string;
  status: ReadinessStatus;
  title: string;
  detail: string;
  source: SourceLink;
}

export interface ReadinessProfile {
  network: "bitcoin" | "ethereum" | "solana";
  name: string;
  /** What is live on mainnet today, stated plainly. */
  mainnet: string;
  entries: ReadinessEntry[];
}

export const READINESS: ReadinessProfile[] = [
  {
    network: "bitcoin",
    name: "Bitcoin",
    mainnet: "No post-quantum signature scheme or quantum-resistant output type is active on mainnet.",
    entries: [
      {
        date: "2026-02",
        status: "Draft proposal",
        title: "BIP 360: Pay-to-Merkle-Root (P2MR)",
        detail: "A soft-fork proposal for an output type that commits to a script tree without Taproot's key-path spend. Status in the repository: Draft. It does not itself add post-quantum signatures.",
        source: { label: "BIP 360 text", url: "https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki" },
      },
      {
        date: "2026-03",
        status: "Testnet",
        title: "Third-party testnet implementation of BIP 360",
        detail: "BTQ Technologies released a separate \"Bitcoin Quantum\" testnet implementing P2MR. This is not Bitcoin's own testnet.",
        source: { label: "The Quantum Insider", url: "https://thequantuminsider.com/2026/03/20/btq-technologies-implements-bip-360-quantum-resistant-bitcoin-transactions-testnet/" },
      },
    ],
  },
  {
    network: "ethereum",
    name: "Ethereum",
    mainnet: "Accounts and validators still rely on ECDSA and BLS signatures. No post-quantum scheme is active at the protocol level.",
    entries: [
      {
        date: "2024-03",
        status: "Research",
        title: "Quantum-emergency recovery fork",
        detail: "A described procedure for recovering funds from exposed accounts through a hard fork and proofs of seed knowledge.",
        source: { label: "ethresear.ch", url: "https://ethresear.ch/t/how-to-hard-fork-to-save-most-users-funds-in-a-quantum-emergency/18901" },
      },
      {
        date: "2026-01",
        status: "Organisation",
        title: "Ethereum Foundation forms a Post-Quantum team",
        detail: "A dedicated team is formed within the Ethereum Foundation, with work tracked publicly.",
        source: { label: "ethereum.org roadmap", url: "https://ethereum.org/roadmap/future-proofing/" },
      },
      {
        date: "2026-03",
        status: "Planning target",
        title: "Public post-quantum roadmap",
        detail: "pq.ethereum.org sets out milestones across the consensus, data and execution layers. ethereum.org describes roughly 2029 for core infrastructure as a planning target, not a commitment.",
        source: { label: "pq.ethereum.org", url: "https://pq.ethereum.org/" },
      },
    ],
  },
  {
    network: "solana",
    name: "Solana",
    mainnet: "Wallets sign with Ed25519. Post-quantum protection is available only through an opt-in vault program, not at the protocol level.",
    entries: [
      {
        date: "2025-01",
        status: "Opt-in tool",
        title: "Solana Winternitz Vault",
        detail: "A program that guards funds with hash-based Winternitz one-time signatures. Users must choose to move funds into it.",
        source: { label: "Decrypt", url: "https://decrypt.co/299511" },
      },
      {
        date: "2025-12",
        status: "Testnet",
        title: "Post-quantum signatures on a Solana testnet",
        detail: "The Solana Foundation and Project Eleven report a threat assessment and a testnet prototype using post-quantum digital signatures.",
        source: { label: "Cointelegraph", url: "https://cointelegraph.com/news/solana-bids-for-quantum-resistance-testnet-goes-post-quantum" },
      },
      {
        date: "2026-04",
        status: "Testnet",
        title: "Falcon test implementations in two validator clients",
        detail: "Anza and Firedancer each implement a test version of the Falcon signature scheme.",
        source: { label: "solana.com", url: "https://solana.com/news/quantum-readiness" },
      },
    ],
  },
];
