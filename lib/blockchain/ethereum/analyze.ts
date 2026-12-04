import { createPublicClient, fallback, formatEther, http, type Hex } from "viem";
import { mainnet } from "viem/chains";
import { UpstreamError } from "@/lib/http";
import type { ParsedEthereum } from "@/lib/validation/address";
import type { ClassificationCode, EvidenceItem, KeyState, ScanResult, TxItem } from "@/types/scan";
import { classification, NOT_EXPLOITABLE_TODAY, NO_PQ_CLAIM } from "../shared";
import { fetchEthereumHistory, type ExplorerHistory } from "./explorer";
import { recoverSenderKey } from "./recover";

export function ethereumRpcUrls(): string[] {
  const custom = process.env.ETHEREUM_RPC_URL?.split(",").map((s) => s.trim()).filter(Boolean) ?? [];
  return [...custom, "https://ethereum-rpc.publicnode.com", "https://eth.drpc.org"];
}

export function ethereumClient() {
  return createPublicClient({
    chain: mainnet,
    transport: fallback(ethereumRpcUrls().map((u) => http(u, { timeout: 9000, retryCount: 0 }))),
  });
}

export interface EthereumFacts {
  balanceWei: bigint;
  code: Hex | undefined;
  nonce: number;
  history: ExplorerHistory | null;
  historyError: string | null;
  recovered: { publicKey: Hex; txHash: Hex } | null;
}

/** EIP-7702 delegation designator: 0xef0100 followed by a 20-byte address. */
export function delegationTarget(code: Hex | undefined): string | null {
  if (!code) return null;
  const c = code.toLowerCase();
  return c.startsWith("0xef0100") && c.length === 48 ? `0x${c.slice(8)}` : null;
}

export async function fetchEthereumFacts(parsed: ParsedEthereum, onRetrieved: () => void = () => {}): Promise<EthereumFacts> {
  const client = ethereumClient();
  const address = parsed.address;
  let balanceWei: bigint, code: Hex | undefined, nonce: number;
  try {
    [balanceWei, code, nonce] = await Promise.all([
      client.getBalance({ address }),
      client.getCode({ address }),
      client.getTransactionCount({ address }),
    ]);
  } catch (err) {
    const msg = (err as Error)?.message ?? "";
    const kind = /timed? ?out/i.test(msg) ? "timeout" : /429|rate/i.test(msg) ? "rate_limited" : "network";
    throw new UpstreamError("Ethereum RPC", kind, null, "The Ethereum RPC endpoints did not return account data.");
  }
  const isContract = !!code && code !== "0x" && !delegationTarget(code);

  let history: ExplorerHistory | null = null;
  let historyError: string | null = null;
  try {
    history = await fetchEthereumHistory(address, !isContract && nonce > 0);
  } catch (err) {
    historyError = (err as Error)?.message || "The block explorer did not respond.";
  }

  onRetrieved();

  let recovered: EthereumFacts["recovered"] = null;
  if (!isContract && history?.outgoing) {
    try {
      const tx = await client.getTransaction({ hash: history.outgoing.hash });
      const publicKey = await recoverSenderKey(tx, address);
      if (publicKey) recovered = { publicKey, txHash: tx.hash };
    } catch {
      /* evidence is optional; the nonce already establishes exposure */
    }
  }
  return { balanceWei, code, nonce, history, historyError, recovered };
}

export function analyzeEthereum(parsed: ParsedEthereum, f: EthereumFacts): Omit<ScanResult, "scannedAt" | "cached"> {
  const address = parsed.address;
  const delegate = delegationTarget(f.code);
  const isContract = !!f.code && f.code !== "0x" && !delegate;
  const txUrl = (h: string) => `https://etherscan.io/tx/${h}`;
  const evidence: EvidenceItem[] = [];
  const explanation: string[] = [];
  const limitations: string[] = [];
  let code: ClassificationCode;
  let keyState: KeyState;
  let summary: string;
  let addressType: ScanResult["addressType"];

  if (isContract) {
    code = "not_applicable";
    keyState = "no_key";
    summary = "This is a smart contract. It has no private key of its own, so key exposure does not apply to the address itself.";
    addressType = { code: "contract", label: "Smart contract account", description: "An account controlled by deployed bytecode rather than a private key." };
    evidence.push({ label: "Deployed bytecode", value: `${(f.code!.length - 2) / 2} bytes`, mono: true });
    explanation.push(
      "A contract address is derived from its deployer and is governed by its code. No signature from the contract's own address ever exists, so there is no public key to expose.",
      "A contract's quantum exposure is inherited from whatever authorises its actions: owner accounts, multisig signers, or signature checks written into the code. Each of those accounts would need to be scanned separately.",
    );
  } else {
    addressType = delegate
      ? { code: "eoa_7702", label: "Externally owned account with EIP-7702 delegation", description: `A key-controlled account that delegates execution to contract ${delegate}.` }
      : { code: "eoa", label: "Externally owned account (EOA)", description: "An account controlled by a single secp256k1 private key." };
    if (delegate) evidence.push({ label: "Delegates to", value: delegate, mono: true, href: `https://etherscan.io/address/${delegate}` });
    evidence.push({ label: "Account nonce (signed actions on mainnet)", value: String(f.nonce), mono: true });

    if (f.nonce > 0 || f.recovered) {
      code = "exposed";
      keyState = "revealed";
      summary = `This account has a nonce of ${f.nonce}, so it has signed on mainnet. Its public key can be recovered from any of those signatures.`;
      if (f.recovered) {
        evidence.unshift(
          { label: "Public key (recovered from signature)", value: f.recovered.publicKey, mono: true, verified: true },
          { label: "Recovered from transaction", value: f.recovered.txHash, mono: true, href: txUrl(f.recovered.txHash) },
        );
        explanation.push("QuantDash rebuilt the signed payload of the transaction above, ran ECDSA public-key recovery on its signature, and confirmed that the Keccak-256 hash of the recovered key ends in this address.");
      } else {
        limitations.push("The nonce shows this account has signed, but QuantDash did not retrieve a transaction to recover the key from in this scan, so the key itself is not shown.");
      }
      explanation.push(
        "An Ethereum address is the last 20 bytes of the Keccak-256 hash of a public key. That hides the key only until the account signs. ECDSA signatures on secp256k1 allow anyone to compute the signer's public key from the signature and the signed message.",
        "Unlike Bitcoin, an Ethereum account cannot rotate to a fresh key by moving to a change address. Every later transaction is authorised by the same, already-public key.",
      );
    } else {
      code = "not_observed";
      keyState = "hashed";
      summary = "This account has a nonce of 0, so it has never signed on Ethereum mainnet. Only the hash of its public key is known from this chain.";
      explanation.push(
        "An Ethereum address is the last 20 bytes of the Keccak-256 hash of a public key. Until the account signs something, the key is not derivable from on-chain data.",
        "The nonce comes from current chain state through an RPC node, not from a paged transaction list, so a nonce of 0 is a complete answer for mainnet transactions.",
      );
      limitations.push(
        "The same key controls this address on every EVM chain. A transaction on a rollup or sidechain would expose it, and QuantDash checks Ethereum mainnet only.",
        "Off-chain signatures (token permits, sign-in messages, order signatures) also reveal the key and may have been published by a third party.",
      );
    }
  }

  explanation.push(NOT_EXPLOITABLE_TODAY, NO_PQ_CLAIM);

  const h = f.history;
  const items: TxItem[] = (h?.recent ?? []).map((t) => {
    const out = t.from.toLowerCase() === address.toLowerCase();
    const inn = !!t.to && t.to.toLowerCase() === address.toLowerCase();
    return {
      id: t.hash,
      timestamp: t.timestamp,
      direction: out && inn ? "self" : out ? "out" : inn ? "in" : "unknown",
      amount: formatEther(BigInt(t.valueWei)),
      href: txUrl(t.hash),
      failed: t.failed,
    };
  });
  const total = h?.totalCount ?? null;
  const complete = !!h && total !== null && items.length >= total;
  let note: string;
  if (!h) {
    note = `Transaction history is unavailable: ${f.historyError}`;
    limitations.push("The transaction list could not be retrieved, so activity is not shown. Balance, account type and nonce come from the RPC node and are unaffected.");
  } else if (complete) {
    note = `All ${items.length} transactions retrieved from ${h.provider.name}.`;
  } else {
    note = total !== null
      ? `Showing the ${items.length} most recent of ${total.toLocaleString("en-US")} transactions from ${h.provider.name}.`
      : `Showing the ${items.length} most recent transactions from ${h.provider.name}. The total was not reported.`;
    limitations.push("The transaction list is a recent window, not the full history. It lists top-level transactions only: internal calls and token transfers are not included.");
  }

  return {
    address,
    network: "ethereum",
    addressType,
    balance: { amount: formatEther(f.balanceWei), symbol: "ETH" },
    algorithm: isContract
      ? { name: "Defined by contract code", detail: "No signature scheme is tied to the contract address itself." }
      : { name: "ECDSA", detail: "secp256k1 elliptic curve, with public-key recovery" },
    keyState,
    classification: classification(code),
    summary,
    evidence,
    explanation,
    limitations,
    history: { totalCount: total, fetchedCount: items.length, complete, items, note },
    sources: [
      { name: "Ethereum JSON-RPC node (balance, code, nonce)", url: "https://ethereum.org/en/developers/docs/apis/json-rpc/" },
      ...(h ? [{ name: `${h.provider.name} (transaction list)`, url: h.provider.url }] : []),
    ],
  };
}
