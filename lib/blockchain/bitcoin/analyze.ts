import { sha256 } from "@noble/hashes/sha2.js";
import { ripemd160 } from "@noble/hashes/legacy.js";
import type { ParsedBitcoin, BitcoinScriptType } from "@/lib/validation/address";
import type { EvidenceItem, KeyState, ScanResult, TxItem, ClassificationCode } from "@/types/scan";
import { classification, formatUnits, fromHex, toHex, NOT_EXPLOITABLE_TODAY, NO_PQ_CLAIM } from "../shared";
import { MAX_TXS, type EsploraAddress, type EsploraProvider, type EsploraTx } from "./esplora";

const TYPE_INFO: Record<BitcoinScriptType, { label: string; description: string }> = {
  p2pkh: { label: "P2PKH (legacy)", description: "Pay to public key hash. The address commits to HASH160 of one ECDSA public key." },
  p2sh: { label: "P2SH (script hash)", description: "Pay to script hash. The address commits to HASH160 of a redeem script, commonly multisig or wrapped SegWit." },
  p2wpkh: { label: "P2WPKH (native SegWit v0)", description: "Pay to witness public key hash. The address commits to HASH160 of one ECDSA public key." },
  p2wsh: { label: "P2WSH (native SegWit v0 script)", description: "Pay to witness script hash. The address commits to SHA-256 of a witness script." },
  p2tr: { label: "P2TR (Taproot, SegWit v1)", description: "Pay to Taproot. The address encodes a 32-byte Schnorr output public key directly." },
  witness_unknown: { label: "Unknown witness program", description: "A SegWit address with a witness version or program length QuantDash does not interpret." },
};

const PUBKEY_RE = /^(?:0[23][0-9a-f]{64}|04[0-9a-f]{128})$/;
const hash160 = (b: Uint8Array) => ripemd160(sha256(b));

function pubkeysInAsm(asm: string | undefined): string[] {
  if (!asm) return [];
  return asm.split(" ").filter((t) => PUBKEY_RE.test(t));
}

interface Reveal { txid: string; keys: string[]; verified: boolean; via: string }

/** Find public-key material published by a transaction that spends from this address. */
export function findReveal(parsed: ParsedBitcoin, txs: EsploraTx[]): { spendTxid: string | null; reveal: Reveal | null } {
  let spendTxid: string | null = null;
  for (const tx of txs) {
    for (const vin of tx.vin) {
      if (vin.prevout?.scriptpubkey_address !== parsed.address) continue;
      spendTxid ??= tx.txid;
      const programHex = toHex(parsed.program);
      if (parsed.type === "p2wpkh") {
        const key = vin.witness?.[1];
        if (key && PUBKEY_RE.test(key)) {
          return { spendTxid, reveal: { txid: tx.txid, keys: [key], verified: toHex(hash160(fromHex(key))) === programHex, via: "witness" } };
        }
      } else if (parsed.type === "p2pkh") {
        const key = vin.scriptsig_asm.split(" ").pop();
        if (key && PUBKEY_RE.test(key)) {
          return { spendTxid, reveal: { txid: tx.txid, keys: [key], verified: toHex(hash160(fromHex(key))) === programHex, via: "scriptSig" } };
        }
      } else if (parsed.type === "p2sh") {
        const w = vin.witness;
        if (w && w.length === 2 && PUBKEY_RE.test(w[1]) && !vin.inner_witnessscript_asm) {
          return { spendTxid, reveal: { txid: tx.txid, keys: [w[1]], verified: false, via: "witness of a wrapped P2WPKH spend" } };
        }
        const keys = [...pubkeysInAsm(vin.inner_witnessscript_asm), ...pubkeysInAsm(vin.inner_redeemscript_asm)];
        if (keys.length) return { spendTxid, reveal: { txid: tx.txid, keys, verified: false, via: "revealed redeem script" } };
      } else if (parsed.type === "p2wsh") {
        const keys = pubkeysInAsm(vin.inner_witnessscript_asm);
        if (keys.length) return { spendTxid, reveal: { txid: tx.txid, keys, verified: false, via: "revealed witness script" } };
      }
    }
  }
  return { spendTxid, reveal: null };
}

function toItems(address: string, txs: EsploraTx[], site: string): TxItem[] {
  return txs.map((tx) => {
    let net = 0n;
    for (const vin of tx.vin) if (vin.prevout?.scriptpubkey_address === address) net -= BigInt(vin.prevout.value);
    for (const out of tx.vout) if (out.scriptpubkey_address === address) net += BigInt(out.value);
    return {
      id: tx.txid,
      timestamp: tx.status.block_time ?? null,
      direction: net > 0n ? "in" : net < 0n ? "out" : "self",
      amount: formatUnits(net < 0n ? -net : net, 8),
      href: `${site}/tx/${tx.txid}`,
      pending: !tx.status.confirmed,
    } satisfies TxItem;
  });
}

const shortKey = (k: string) => (k.length > 70 ? `${k.slice(0, 34)}…${k.slice(-16)}` : k);

export function analyzeBitcoin(
  parsed: ParsedBitcoin,
  info: EsploraAddress,
  txs: EsploraTx[],
  provider: EsploraProvider,
): Omit<ScanResult, "scannedAt" | "cached"> {
  const c = info.chain_stats;
  const m = info.mempool_stats;
  const funded = c.funded_txo_count + m.funded_txo_count;
  const spent = c.spent_txo_count + m.spent_txo_count;
  const totalTx = c.tx_count + m.tx_count;
  const balanceSats = BigInt(c.funded_txo_sum) + BigInt(m.funded_txo_sum) - BigInt(c.spent_txo_sum) - BigInt(m.spent_txo_sum);
  const unspent = funded - spent;
  const { spendTxid, reveal } = findReveal(parsed, txs);
  const txLink = (id: string) => `${provider.site}/tx/${id}`;

  const evidence: EvidenceItem[] = [
    { label: "Outputs received", value: String(funded), mono: true },
    { label: "Outputs spent", value: String(spent), mono: true },
    { label: "Unspent outputs", value: String(unspent), mono: true },
  ];
  const explanation: string[] = [];
  const limitations: string[] = [];
  let code: ClassificationCode;
  let keyState: KeyState;
  let summary: string;

  const isKeyHash = parsed.type === "p2pkh" || parsed.type === "p2wpkh";
  const isScriptHash = parsed.type === "p2sh" || parsed.type === "p2wsh";

  if (parsed.type === "p2tr") {
    code = "exposed";
    keyState = "is_address";
    summary = "A Taproot address encodes its output public key directly, so the key is public as soon as the address is.";
    evidence.unshift({ label: "Output key (x-only, from the address)", value: toHex(parsed.program), mono: true, verified: true });
    explanation.push(
      "Taproot (BIP-341) outputs do not hide the key behind a hash. The 32 bytes encoded in the address are the tweaked Schnorr output public key, and they appear in every output paying this address. Exposure does not depend on whether the address has ever spent.",
      "Because the key is visible while coins are at rest, Taproot outputs are in the long-exposure category alongside reused addresses and early pay-to-public-key outputs, rather than the hashed-until-spent category.",
    );
    if (funded === 0) limitations.push("No outputs have paid this address according to the source, so no funds are associated with the exposed key on-chain.");
  } else if (isKeyHash) {
    if (spent > 0) {
      code = "exposed";
      keyState = "revealed";
      summary = `This address has spent ${spent} output${spent === 1 ? "" : "s"}. Spending publishes the public key in the transaction.`;
      if (reveal) {
        evidence.unshift(
          { label: `Public key (from ${reveal.via})`, value: reveal.keys[0], mono: true, verified: reveal.verified },
          { label: "Revealed in transaction", value: reveal.txid, mono: true, href: txLink(reveal.txid) },
        );
        if (reveal.verified) explanation.push("QuantDash hashed the revealed key with SHA-256 then RIPEMD-160 and confirmed the result equals the 20-byte hash encoded in this address.");
      } else {
        limitations.push(`The source reports ${spent} spent output${spent === 1 ? "" : "s"}, but the spending transaction is not among the ${txs.length} most recent transactions retrieved, so the key itself is not shown. The classification rests on the spent-output count.`);
      }
      explanation.push(
        "The address commits only to a hash of the public key. To spend, the owner must publish the full public key and a signature, after which the key is permanently on-chain.",
        unspent > 0
          ? `${unspent} unspent output${unspent === 1 ? "" : "s"} still sit at this address after its key was revealed (address reuse). Those coins are held by an already-public key.`
          : "No unspent outputs remain at this address, so no coins are currently held by the revealed key here.",
      );
    } else {
      code = "not_observed";
      keyState = "hashed";
      summary = funded > 0
        ? "This address has received funds but never spent, so only the hash of its public key is on-chain."
        : "This address has no on-chain activity. Only the hash of its public key is encoded in the address.";
      explanation.push(
        "The address commits to HASH160 (SHA-256 then RIPEMD-160) of the public key. Until an output is spent, the key itself is not published on the Bitcoin blockchain.",
        "Shor's algorithm needs the public key as input. Recovering a key from its hash would instead require a preimage attack on the hash functions, where Grover's algorithm offers only a quadratic speed-up.",
      );
      limitations.push(
        "\"Not observed\" covers the Bitcoin blockchain only. The same key may have been revealed elsewhere: on a fork chain, in a signed message, to a wallet service through an extended public key, or under another address type.",
        "The key would become public for a short window when a spend is broadcast and before it confirms.",
      );
    }
  } else if (isScriptHash) {
    if (spent > 0 && reveal) {
      code = "exposed";
      keyState = "revealed";
      summary = `A spend from this address revealed its script, which contains ${reveal.keys.length} public key${reveal.keys.length === 1 ? "" : "s"}.`;
      evidence.unshift(
        ...reveal.keys.slice(0, 5).map((k, i) => ({ label: `Public key ${i + 1} (from ${reveal.via})`, value: shortKey(k), mono: true })),
        { label: "Revealed in transaction", value: reveal.txid, mono: true, href: txLink(reveal.txid) },
      );
      if (reveal.keys.length > 5) limitations.push(`${reveal.keys.length - 5} further public keys in the script are not listed.`);
      explanation.push(
        "The address commits to a hash of a script. Spending requires publishing the full script, including any public keys it checks signatures against.",
        "For multisignature scripts an attacker would need to derive enough private keys to meet the signing threshold, not just one.",
        unspent > 0 ? `${unspent} unspent output${unspent === 1 ? "" : "s"} remain at this address after its script was revealed.` : "No unspent outputs remain at this address.",
      );
    } else if (spent > 0) {
      code = "insufficient_data";
      keyState = "unknown";
      summary = "This address has spent, which reveals its script, but QuantDash could not identify public keys in the data it retrieved.";
      explanation.push("A script-hash spend always publishes the script. Whether that script contains ordinary public keys depends on the script, and either the spending transaction is outside the retrieved window or the script uses a form QuantDash does not parse.");
      if (spendTxid) evidence.unshift({ label: "Spending transaction", value: spendTxid, mono: true, href: txLink(spendTxid) });
    } else {
      code = "not_observed";
      keyState = "hashed";
      summary = funded > 0
        ? "This address has received funds but never spent, so its script and any keys inside it remain behind a hash."
        : "This address has no on-chain activity. Its script remains behind a hash.";
      explanation.push("The address commits to a hash of a script. The script, and the public keys inside it, are published only when an output is spent.");
      limitations.push("\"Not observed\" covers the Bitcoin blockchain only. Participants in a multisig or the wallet software that built the script already know its public keys.");
    }
  } else {
    code = "insufficient_data";
    keyState = "unknown";
    summary = "QuantDash does not interpret this witness version, so it cannot say whether a public key is exposed.";
    explanation.push(`This is a SegWit address with witness version ${parsed.witnessVersion}. No standard spending rules that QuantDash supports are defined for it.`);
  }

  explanation.push(NOT_EXPLOITABLE_TODAY, NO_PQ_CLAIM);

  const confirmedFetched = txs.filter((t) => t.status.confirmed).length;
  const complete = txs.length >= totalTx;
  if (!complete) {
    limitations.push(`Only the ${txs.length} most recent of ${totalTx} transactions were retrieved (limit ${MAX_TXS}). Counts of received and spent outputs come from the source's full index and are not affected by this limit.`);
  }

  return {
    address: parsed.address,
    network: "bitcoin",
    addressType: { code: parsed.type, ...TYPE_INFO[parsed.type] },
    balance: { amount: formatUnits(balanceSats, 8), symbol: "BTC" },
    algorithm: parsed.type === "p2tr"
      ? { name: "Schnorr (BIP-340)", detail: "secp256k1 elliptic curve. Tapscript spends may involve further keys." }
      : isScriptHash
        ? { name: "ECDSA, as required by the script", detail: "secp256k1 elliptic curve. The script decides how many signatures are needed." }
        : { name: "ECDSA", detail: "secp256k1 elliptic curve" },
    keyState,
    classification: classification(code),
    summary,
    evidence,
    explanation,
    limitations,
    history: {
      totalCount: totalTx,
      fetchedCount: txs.length,
      complete,
      items: toItems(parsed.address, txs, provider.site),
      note: complete
        ? `All ${totalTx} transactions retrieved (${confirmedFetched} confirmed).`
        : `Showing the ${txs.length} most recent of ${totalTx} transactions.`,
    },
    sources: [{ name: provider.name, url: `${provider.site}/address/${parsed.address}` }],
  };
}
