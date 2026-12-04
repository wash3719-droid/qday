/**
 * Live integration checks against real mainnet data. Skipped unless LIVE=1.
 *   LIVE=1 npx vitest run tests/live.test.ts
 */
import { describe, expect, it } from "vitest";
import { scanAddress } from "@/lib/scan";
import { checkHealth } from "@/lib/health";

const live = process.env.LIVE === "1" ? describe : describe.skip;

async function scan(addr: string) {
  const out = await scanAddress(addr);
  if (!out.ok) throw new Error(out.message);
  const r = out.result;
  console.log(`${r.network} ${addr}\n  ${r.addressType.label} | ${r.balance?.amount} ${r.balance?.symbol} | ${r.classification.label}\n  ${r.history.note}\n  ${r.evidence.map((e) => `${e.label}=${e.value.slice(0, 40)}${e.verified ? " (verified)" : ""}`).join("\n  ")}`);
  return r;
}

live("live scans", () => {
  it("upstreams are healthy", async () => {
    const h = await checkHealth();
    console.log(h);
    expect(h.status).toBe("operational");
  });
  it("btc p2pkh never spent", async () => expect((await scan("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa")).classification.code).toBe("not_observed"));
  it("btc p2wpkh spent", async () => {
    const r = await scan("bc1qm34lsc65zpw79lxes69zkqmk6ee3ewf0j77s3h");
    expect(r.classification.code).toBe("exposed");
  });
  it("btc p2wsh", async () => { await scan("bc1qwqdg6squsna38e46795at95yu9atm8azzmyvckulcc7kytlcckxswvvzej"); });
  it("btc p2sh", async () => { await scan("3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy"); });
  it("btc p2tr", async () => expect((await scan("bc1p5cyxnuxmeuwuvkwfem96lqzszd02n6xdcjrs20cac6yqjjwudpxqkedrcr")).classification.code).toBe("exposed"));
  it("eth eoa with history: key recovered", async () => {
    const r = await scan("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045");
    expect(r.classification.code).toBe("exposed");
    expect(r.evidence.some((e) => e.label.startsWith("Public key") && e.verified)).toBe(true);
  });
  it("eth contract", async () => expect((await scan("0xdAC17F958D2ee523a2206206994597C13D831ec7")).classification.code).toBe("not_applicable"));
  it("eth never-signed", async () => expect((await scan("0x000000000000000000000000000000000000dEaD")).classification.code).toBe("not_observed"));
  it("sol wallet", async () => expect((await scan("5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9")).classification.code).toBe("exposed"));
  it("sol mint", async () => expect((await scan("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v")).classification.code).toBe("not_applicable"));
  it("sol program", async () => expect((await scan("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA")).classification.code).toBe("not_applicable"));
  it("sol pda", async () => expect((await scan("5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1")).classification.code).toBe("not_applicable"));
});
