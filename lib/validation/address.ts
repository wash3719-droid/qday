import { base58, bech32, bech32m, createBase58check } from "@scure/base";
import { sha256 } from "@noble/hashes/sha2.js";
import { isAddress, getAddress } from "viem";
import type { Network } from "@/types/scan";

export type BitcoinScriptType = "p2pkh" | "p2sh" | "p2wpkh" | "p2wsh" | "p2tr" | "witness_unknown";

export interface ParsedBitcoin {
  network: "bitcoin";
  address: string;
  type: BitcoinScriptType;
  /** Hash or witness program committed to by the address. */
  program: Uint8Array;
  witnessVersion: number | null;
}
export interface ParsedEthereum {
  network: "ethereum";
  /** EIP-55 checksummed form. */
  address: `0x${string}`;
}
export interface ParsedSolana {
  network: "solana";
  address: string;
  bytes: Uint8Array;
}
export type ParsedAddress = ParsedBitcoin | ParsedEthereum | ParsedSolana;

export type ParseResult =
  | { ok: true; parsed: ParsedAddress }
  | { ok: false; code: "invalid_address" | "network_mismatch"; message: string };

const b58check = createBase58check(sha256);

export function parseBitcoin(input: string): ParsedBitcoin | null {
  const lower = input.toLowerCase();
  if (lower.startsWith("bc1")) {
    // BIP-173: mixed case is invalid.
    if (input !== lower && input !== input.toUpperCase()) return null;
    for (const [codec, isM] of [[bech32, false], [bech32m, true]] as const) {
      try {
        const { prefix, words } = codec.decode(lower as `${string}1${string}`);
        if (prefix !== "bc" || words.length === 0) continue;
        const version = words[0];
        const program = codec.fromWords(words.slice(1));
        // BIP-350: v0 uses bech32, v1+ uses bech32m.
        if ((version === 0) === isM) continue;
        if (version > 16 || program.length < 2 || program.length > 40) continue;
        let type: BitcoinScriptType = "witness_unknown";
        if (version === 0) {
          if (program.length === 20) type = "p2wpkh";
          else if (program.length === 32) type = "p2wsh";
          else continue;
        } else if (version === 1 && program.length === 32) type = "p2tr";
        return { network: "bitcoin", address: lower, type, program, witnessVersion: version };
      } catch {
        /* try next codec */
      }
    }
    return null;
  }
  if (/^[13][1-9A-HJ-NP-Za-km-z]{24,34}$/.test(input)) {
    try {
      const payload = b58check.decode(input);
      if (payload.length !== 21) return null;
      const version = payload[0];
      const program = payload.slice(1);
      if (version === 0x00) return { network: "bitcoin", address: input, type: "p2pkh", program, witnessVersion: null };
      if (version === 0x05) return { network: "bitcoin", address: input, type: "p2sh", program, witnessVersion: null };
    } catch {
      return null;
    }
  }
  return null;
}

export function parseEthereum(input: string): ParsedEthereum | null {
  if (!/^0x[0-9a-fA-F]{40}$/.test(input)) return null;
  // strict: a mixed-case address must carry a valid EIP-55 checksum.
  if (!isAddress(input, { strict: true })) return null;
  return { network: "ethereum", address: getAddress(input) };
}

export function parseSolana(input: string): ParsedSolana | null {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(input)) return null;
  try {
    const bytes = base58.decode(input);
    if (bytes.length !== 32) return null;
    return { network: "solana", address: input, bytes };
  } catch {
    return null;
  }
}

const PARSERS: Record<Network, (s: string) => ParsedAddress | null> = {
  bitcoin: parseBitcoin,
  ethereum: parseEthereum,
  solana: parseSolana,
};

/** Detect the network from the address format, or validate against an explicit choice. */
export function parseAddress(raw: string, hint?: Network): ParseResult {
  const input = raw.trim();
  if (!input) return { ok: false, code: "invalid_address", message: "Enter an address to scan." };
  if (input.length > 100) return { ok: false, code: "invalid_address", message: "That is too long to be an address." };

  if (hint) {
    const parsed = PARSERS[hint](input);
    if (parsed) return { ok: true, parsed };
    const other = (Object.keys(PARSERS) as Network[]).find((n) => n !== hint && PARSERS[n](input));
    if (other) {
      return {
        ok: false,
        code: "network_mismatch",
        message: `This is a valid ${other} address, not a ${hint} address. Switch the network or use auto-detect.`,
      };
    }
    return { ok: false, code: "invalid_address", message: `Not a valid ${hint} address. Check for missing or mistyped characters.` };
  }

  const matches = (Object.keys(PARSERS) as Network[]).map((n) => PARSERS[n](input)).filter((p): p is ParsedAddress => p !== null);
  if (matches.length === 1) return { ok: true, parsed: matches[0] };
  if (matches.length > 1) {
    return { ok: false, code: "invalid_address", message: "This address format matches more than one network. Select the network manually." };
  }
  if (/^0x[0-9a-fA-F]{40}$/.test(input)) {
    return { ok: false, code: "invalid_address", message: "The Ethereum address checksum does not match. Check the capitalisation or paste it again." };
  }
  return {
    ok: false,
    code: "invalid_address",
    message: "Not a recognised Bitcoin, Ethereum or Solana mainnet address. Check for missing or mistyped characters.",
  };
}
