import { describe, expect, it } from "vitest";
import { analyzeBitcoin } from "@/lib/blockchain/bitcoin/analyze";
import type { EsploraAddress, EsploraTx } from "@/lib/blockchain/bitcoin/esplora";
import { analyzeEthereum, delegationTarget, type EthereumFacts } from "@/lib/blockchain/ethereum/analyze";
import { analyzeSolana, isOnCurve, type SolanaFacts } from "@/lib/blockchain/solana/analyze";
import { formatUnits } from "@/lib/blockchain/shared";
import { parseBitcoin, parseEthereum, parseSolana } from "@/lib/validation/address";

const provider = { name: "test", api: "https://x/api", site: "https://x" };
const stats = (funded: number, spent: number, txs: number) => ({ funded_txo_count: funded, funded_txo_sum: funded * 1000, spent_txo_count: spent, spent_txo_sum: spent * 1000, tx_count: txs });
const info = (a: string, funded: number, spent: number, txs: number): EsploraAddress => ({ address: a, chain_stats: stats(funded, spent, txs), mempool_stats: stats(0, 0, 0) });

describe("bitcoin classification", () => {
  // BIP-173 example: HASH160 of this key is the program of this address.
  const addr = "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4";
  const key = "0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798";
  const spend: EsploraTx = {
    txid: "aa".repeat(32),
    vin: [{ txid: "bb".repeat(32), vout: 0, prevout: { scriptpubkey: "", scriptpubkey_type: "v0_p2wpkh", scriptpubkey_address: addr, value: 1000 }, scriptsig: "", scriptsig_asm: "", witness: ["30".repeat(71), key], is_coinbase: false }],
    vout: [{ scriptpubkey_address: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa", value: 900 }],
    status: { confirmed: true, block_time: 1700000000 },
  };

  it("unspent key-hash address: not observed", () => {
    const r = analyzeBitcoin(parseBitcoin(addr)!, info(addr, 2, 0, 2), [], provider);
    expect(r.classification.code).toBe("not_observed");
    expect(r.keyState).toBe("hashed");
    expect(r.balance?.amount).toBe("0.00002");
  });

  it("spent key-hash address: exposed, key verified against the address", () => {
    const r = analyzeBitcoin(parseBitcoin(addr)!, info(addr, 2, 1, 3), [spend], provider);
    expect(r.classification.code).toBe("exposed");
    const k = r.evidence.find((e) => e.value === key);
    expect(k?.verified).toBe(true);
    expect(r.history.items[0].direction).toBe("out");
  });

  it("spent but spending tx outside the window: exposed with a stated limitation", () => {
    const r = analyzeBitcoin(parseBitcoin(addr)!, info(addr, 500, 1, 501), [], provider);
    expect(r.classification.code).toBe("exposed");
    expect(r.history.complete).toBe(false);
    expect(r.limitations.join(" ")).toMatch(/not among/);
  });

  it("taproot: exposed by construction even with no activity", () => {
    const a = "bc1p5cyxnuxmeuwuvkwfem96lqzszd02n6xdcjrs20cac6yqjjwudpxqkedrcr";
    const r = analyzeBitcoin(parseBitcoin(a)!, info(a, 0, 0, 0), [], provider);
    expect(r.classification.code).toBe("exposed");
    expect(r.keyState).toBe("is_address");
  });

  it("script hash spent without identifiable keys: insufficient data", () => {
    const a = "3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy";
    const r = analyzeBitcoin(parseBitcoin(a)!, info(a, 3, 1, 4), [], provider);
    expect(r.classification.code).toBe("insufficient_data");
  });

  it("never claims post-quantum protection", () => {
    const r = analyzeBitcoin(parseBitcoin(addr)!, info(addr, 0, 0, 0), [], provider);
    expect(r.classification.code).not.toBe("pq_verified");
  });
});

describe("ethereum classification", () => {
  const p = parseEthereum("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045")!;
  const base: EthereumFacts = { balanceWei: 10n ** 18n, code: undefined, nonce: 0, history: null, historyError: "offline", recovered: null };

  it("nonce 0 EOA: not observed, and history failure is stated rather than hidden", () => {
    const r = analyzeEthereum(p, base);
    expect(r.classification.code).toBe("not_observed");
    expect(r.history.note).toMatch(/unavailable/);
    expect(r.balance?.amount).toBe("1");
  });
  it("nonce > 0 EOA: exposed even when the explorer is down", () => {
    expect(analyzeEthereum(p, { ...base, nonce: 7 }).classification.code).toBe("exposed");
  });
  it("contract: not applicable", () => {
    expect(analyzeEthereum(p, { ...base, code: "0x6080604052", nonce: 1 }).classification.code).toBe("not_applicable");
  });
  it("EIP-7702 delegated EOA is still treated as key-controlled", () => {
    const code = "0xef01005a7fc11397e9a8ad41bf10bf13f22b0a63f96f6d" as const;
    expect(delegationTarget(code)).toBe("0x5a7fc11397e9a8ad41bf10bf13f22b0a63f96f6d");
    const r = analyzeEthereum(p, { ...base, code, nonce: 3 });
    expect(r.classification.code).toBe("exposed");
    expect(r.addressType.code).toBe("eoa_7702");
  });
});

describe("solana classification", () => {
  const facts = (account: SolanaFacts["account"]): SolanaFacts => ({ account, signatures: [], signaturesError: null, signedTx: null, provider: "test" });
  const wallet = parseSolana("5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9")!;
  const SYSTEM = "11111111111111111111111111111111";

  it("system-owned on-curve account: exposed by construction", () => {
    const r = analyzeSolana(wallet, facts({ lamports: 2_500_000_000, owner: SYSTEM, executable: false, space: 0, data: ["", "base64"] }));
    expect(r.classification.code).toBe("exposed");
    expect(r.balance?.amount).toBe("2.5");
  });
  it("program-owned account: not applicable", () => {
    const r = analyzeSolana(wallet, facts({ lamports: 1, owner: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", executable: false, space: 82, data: { program: "spl-token", parsed: { type: "mint" } } }));
    expect(r.classification.code).toBe("not_applicable");
    expect(r.addressType.label).toMatch(/mint/);
  });
  it("executable: not applicable", () => {
    expect(analyzeSolana(wallet, facts({ lamports: 1, owner: "BPFLoader2111111111111111111111111111111111", executable: true, space: 10, data: ["", "base64"] })).classification.code).toBe("not_applicable");
  });
  it("no account on-chain: insufficient data", () => {
    expect(analyzeSolana(wallet, facts(null)).classification.code).toBe("insufficient_data");
  });
  it("off-curve address: not applicable", () => {
    const pda = parseSolana("5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1")!;
    expect(isOnCurve(pda.bytes)).toBe(false);
    expect(analyzeSolana(pda, facts(null)).classification.code).toBe("not_applicable");
  });
});

describe("formatUnits", () => {
  it("formats without floating point", () => {
    expect(formatUnits(123456789n, 8)).toBe("1.23456789");
    expect(formatUnits(100000000n, 8)).toBe("1");
    expect(formatUnits(0n, 9)).toBe("0");
  });
});
