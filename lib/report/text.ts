import { NETWORK_LABEL, type ScanResult } from "@/types/scan";
import { utc } from "@/lib/format";

/** Plain-text summary of a scan, used by "Copy results". */
export function reportText(r: ScanResult): string {
  return [
    "QuantDash QScan report",
    `Address: ${r.address}`,
    `Network: ${NETWORK_LABEL[r.network]}`,
    `Address type: ${r.addressType.label}`,
    r.balance ? `Balance: ${r.balance.amount} ${r.balance.symbol}` : null,
    `Signature algorithm: ${r.algorithm.name}`,
    `Classification: ${r.classification.label}`,
    `Reason: ${r.summary}`,
    "",
    "Evidence:",
    ...r.evidence.map((e) => `- ${e.label}: ${e.value}`),
    "",
    `History: ${r.history.note}`,
    `Sources: ${r.sources.map((s) => s.name).join("; ")}`,
    `Scanned: ${utc(r.scannedAt)}`,
    "",
    "Public-key exposure is not present-day exploitability. QuantDash is an unaudited educational and research platform.",
  ]
    .filter((l) => l !== null)
    .join("\n");
}
