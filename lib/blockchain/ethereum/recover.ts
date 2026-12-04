import { keccak256, recoverPublicKey, serializeTransaction, type Hex, type Transaction, type TransactionSerializable } from "viem";
import { publicKeyToAddress } from "viem/accounts";

/** Rebuild the payload the sender signed, without the signature. */
export function unsignedPayload(tx: Transaction): TransactionSerializable {
  const base = { nonce: tx.nonce, gas: tx.gas, to: tx.to ?? undefined, value: tx.value, data: tx.input };
  switch (tx.type) {
    case "legacy": {
      // v of 27/28 means the signature predates EIP-155 and does not commit to a chain id.
      const preEip155 = tx.v === 27n || tx.v === 28n;
      return { ...base, type: "legacy", gasPrice: tx.gasPrice, chainId: preEip155 ? undefined : tx.chainId };
    }
    case "eip2930":
      return { ...base, type: "eip2930", chainId: tx.chainId, gasPrice: tx.gasPrice, accessList: tx.accessList };
    case "eip1559":
      return { ...base, type: "eip1559", chainId: tx.chainId, maxFeePerGas: tx.maxFeePerGas, maxPriorityFeePerGas: tx.maxPriorityFeePerGas, accessList: tx.accessList };
    case "eip4844":
      return {
        ...base, to: tx.to!, type: "eip4844", chainId: tx.chainId, maxFeePerGas: tx.maxFeePerGas, maxPriorityFeePerGas: tx.maxPriorityFeePerGas,
        maxFeePerBlobGas: tx.maxFeePerBlobGas, blobVersionedHashes: tx.blobVersionedHashes, accessList: tx.accessList,
      };
    case "eip7702":
      return {
        ...base, type: "eip7702", chainId: tx.chainId, maxFeePerGas: tx.maxFeePerGas, maxPriorityFeePerGas: tx.maxPriorityFeePerGas,
        accessList: tx.accessList, authorizationList: tx.authorizationList,
      };
    default:
      throw new Error(`Unsupported transaction type ${(tx as { type: string }).type}`);
  }
}

function yParity(tx: Transaction): number {
  if (tx.type !== "legacy" && tx.yParity !== undefined) return tx.yParity;
  if (tx.v === 27n || tx.v === 28n) return Number(tx.v - 27n);
  if (tx.v === 0n || tx.v === 1n) return Number(tx.v);
  // EIP-155: v = chainId * 2 + 35 + yParity
  return Number((tx.v - 35n) % 2n);
}

/**
 * Recover the sender's uncompressed secp256k1 public key from a signed transaction,
 * and confirm it hashes to the expected address. Returns null if they do not match.
 */
export async function recoverSenderKey(tx: Transaction, expected: string): Promise<Hex | null> {
  const hash = keccak256(serializeTransaction(unsignedPayload(tx)));
  const publicKey = await recoverPublicKey({ hash, signature: { r: tx.r, s: tx.s, yParity: yParity(tx) } });
  return publicKeyToAddress(publicKey).toLowerCase() === expected.toLowerCase() ? publicKey : null;
}
