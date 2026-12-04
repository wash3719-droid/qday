import { utc } from "@/lib/format";
import { NETWORK_LABEL, type ClassificationCode, type ScanResult } from "@/types/scan";
import { METHODOLOGY, REPORT_DISCLAIMER } from "./methodology";

const RGB: Record<ClassificationCode, [number, number, number]> = {
  exposed: [168, 118, 28],
  not_observed: [46, 125, 90],
  pq_verified: [70, 120, 180],
  insufficient_data: [95, 99, 110],
  not_applicable: [95, 99, 110],
};

/** jsPDF's built-in fonts cover Latin-1 only, so replace the few other characters used in results. */
const ascii = (s: string) => s.replace(/…/g, "...").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/—|–/g, "-").replace(/→/g, "->").replace(/[^\x00-\xff]/g, "?");

/** Build a multi-page A4 technical report. jsPDF is loaded on demand. */
export async function reportPdf(r: ScanResult): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 48;
  const CW = W - 2 * M;
  let y = 0;

  const footer = () => {
    const page = doc.getNumberOfPages();
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(120);
    doc.text(`QuantDash QScan report | ${ascii(r.address)}`, M, H - 28, { maxWidth: CW - 60 });
    doc.text(`Page ${page}`, W - M, H - 28, { align: "right" });
  };
  const ensure = (need: number) => {
    if (y + need > H - 56) {
      footer();
      doc.addPage();
      y = 56;
    }
  };
  const heading = (t: string) => {
    ensure(40);
    y += 10;
    doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(20);
    doc.text(t, M, y);
    y += 6;
    doc.setDrawColor(210).setLineWidth(0.5).line(M, y, W - M, y);
    y += 16;
  };
  const para = (t: string, size = 9.5, color = 60) => {
    doc.setFont("helvetica", "normal").setFontSize(size).setTextColor(color);
    for (const line of doc.splitTextToSize(ascii(t), CW) as string[]) {
      ensure(size + 4);
      doc.text(line, M, y);
      y += size + 4;
    }
    y += 5;
  };
  const row = (k: string, v: string, mono = false) => {
    const kw = 150;
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(110);
    const kLines = doc.splitTextToSize(ascii(k), kw - 10) as string[];
    doc.setFont(mono ? "courier" : "helvetica", "normal").setFontSize(mono ? 8.5 : 9.5).setTextColor(25);
    const vLines = doc.splitTextToSize(ascii(v), CW - kw) as string[];
    const lines = Math.max(kLines.length, vLines.length);
    ensure(lines * 13 + 6);
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(110);
    kLines.forEach((l, i) => doc.text(l, M, y + i * 13));
    doc.setFont(mono ? "courier" : "helvetica", "normal").setFontSize(mono ? 8.5 : 9.5).setTextColor(25);
    vLines.forEach((l, i) => doc.text(l, M + kw, y + i * 13));
    y += lines * 13 + 6;
  };

  // Branded header band
  doc.setFillColor(8, 9, 11).rect(0, 0, W, 78, "F");
  try {
    const blob = await (await fetch("/logo-mark.png")).blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result as string);
      fr.onerror = () => reject(fr.error);
      fr.readAsDataURL(blob);
    });
    doc.addImage(dataUrl, "PNG", M, 29, 20.25, 18);
  } catch {
    /* the report is still valid without the mark */
  }
  doc.setFont("helvetica", "bold").setFontSize(15).setTextColor(245);
  doc.text("QuantDash", M + 28, 43.5);
  doc.setFont("courier", "normal").setFontSize(9).setTextColor(160);
  doc.text("QSCAN TECHNICAL REPORT", W - M, 42, { align: "right" });
  y = 112;

  const [cr, cg, cb] = RGB[r.classification.code];
  doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(110);
  doc.text("EXPOSURE CLASSIFICATION", M, y);
  y += 26;
  doc.setFont("helvetica", "bold").setFontSize(22).setTextColor(cr, cg, cb);
  doc.text(r.classification.label, M, y);
  y += 20;
  para(r.summary, 10.5, 30);

  heading("Account");
  row("Wallet address", r.address, true);
  row("Network", NETWORK_LABEL[r.network]);
  row("Address type", `${r.addressType.label}. ${r.addressType.description}`);
  if (r.balance) row("Native balance", `${r.balance.amount} ${r.balance.symbol}`, true);
  row("Cryptographic algorithm", `${r.algorithm.name} (${r.algorithm.detail})`);
  row("Transaction history", r.history.note);
  row("Data source", r.sources.map((s) => s.name).join("; "));
  row("Scan timestamp", utc(r.scannedAt), true);

  heading("Supporting evidence");
  for (const e of r.evidence) row(e.label + (e.verified ? " (checked by QuantDash)" : ""), e.value, !!e.mono);

  heading("Why this classification was assigned");
  for (const p of r.explanation) para(p);

  if (r.limitations.length) {
    heading("Limits of this scan");
    for (const l of r.limitations) para(`- ${l}`);
  }

  heading("Methodology");
  for (const p of METHODOLOGY) para(p);

  heading("Disclaimer");
  para(REPORT_DISCLAIMER);
  para("This report describes public data at the scan timestamp above. It is not a security audit of the address or its owner.", 9, 110);

  footer();
  return doc.output("blob");
}
