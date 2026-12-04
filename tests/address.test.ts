import { describe, expect, it } from "vitest";
import { parseAddress, parseBitcoin } from "@/lib/validation/address";

describe("address detection", () => {
  it.each([
    ["1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa", "p2pkh"],
    ["3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy", "p2sh"],
    ["bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4", "p2wpkh"],
    ["bc1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3qccfmv3", "p2wsh"],
    ["bc1p5cyxnuxmeuwuvkwfem96lqzszd02n6xdcjrs20cac6yqjjwudpxqkedrcr", "p2tr"],
  ])("classifies bitcoin %s as %s", (addr, type) => {
    expect(parseBitcoin(addr)?.type).toBe(type);
    const r = parseAddress(addr);
    expect(r.ok && r.parsed.network).toBe("bitcoin");
  });

  it("accepts upper-case bech32 and rejects mixed case", () => {
    expect(parseBitcoin("BC1QW508D6QEJXTDG4Y5R3ZARVARY0C5XW7KV8F3T4")?.type).toBe("p2wpkh");
    expect(parseBitcoin("bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3T4")).toBeNull();
  });

  it("rejects bad checksums and wrong bech32 variants", () => {
    expect(parseBitcoin("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNb")).toBeNull();
    expect(parseBitcoin("bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t5")).toBeNull();
    // v1 program encoded with bech32 instead of bech32m (BIP-350 invalid vector)
    expect(parseBitcoin("bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqh2y7hd")).toBeNull();
  });

  it("detects ethereum and enforces EIP-55 on mixed case", () => {
    const ok = parseAddress("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045");
    expect(ok.ok && ok.parsed.network).toBe("ethereum");
    const lower = parseAddress("0xd8da6bf26964af9d7eed9e03e53415d37aa96045");
    expect(lower.ok && lower.parsed.address).toBe("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045");
    const bad = parseAddress("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96046");
    expect(bad.ok).toBe(false);
  });

  it("detects solana", () => {
    const r = parseAddress("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v");
    expect(r.ok && r.parsed.network).toBe("solana");
  });

  it("reports empty, garbage and mismatched input", () => {
    expect(parseAddress("   ").ok).toBe(false);
    expect(parseAddress("hello world").ok).toBe(false);
    const mm = parseAddress("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa", "ethereum");
    expect(!mm.ok && mm.code).toBe("network_mismatch");
  });
});
