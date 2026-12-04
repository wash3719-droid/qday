import { utc } from "@/lib/format";
import { NETWORK_LABEL, type ClassificationCode, type ScanResult } from "@/types/scan";
import { REPORT_DISCLAIMER } from "./methodology";

const COLOR: Record<ClassificationCode, string> = {
  exposed: "#c99a45",
  not_observed: "#58a583",
  pq_verified: "#91b9e8",
  insufficient_data: "#8b929c",
  not_applicable: "#8b929c",
};

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, breakAnywhere = false): string[] {
  const lines: string[] = [];
  if (breakAnywhere) {
    let line = "";
    for (const ch of text) {
      if (ctx.measureText(line + ch).width > maxWidth && line) {
        lines.push(line);
        line = ch;
      } else line += ch;
    }
    if (line) lines.push(line);
    return lines;
  }
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Draw a branded 1600×900 report card for a scan and return it as a PNG blob. */
export async function reportPng(r: ScanResult): Promise<Blob> {
  const sans = '"Geist Variable", system-ui, sans-serif';
  const mono = '"Geist Mono Variable", ui-monospace, monospace';
  try {
    await Promise.all([document.fonts.load(`500 40px ${sans}`), document.fonts.load(`400 20px ${sans}`), document.fonts.load(`400 20px ${mono}`), document.fonts.load(`500 20px ${mono}`)]);
  } catch {
    /* fall back to system fonts */
  }
  const W = 1600, H = 900, P = 80;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  const accent = COLOR[r.classification.code];

  ctx.fillStyle = "#08090b";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 8, H);

  // Wordmark: the logo mark, then the name.
  try {
    const logo = new Image();
    logo.src = "/logo-mark.png";
    await logo.decode();
    const lh = 34;
    ctx.drawImage(logo, P, 56, (logo.naturalWidth / logo.naturalHeight) * lh, lh);
  } catch {
    /* the report is still valid without the mark */
  }
  ctx.fillStyle = "#f4f4f5";
  ctx.font = `500 30px ${sans}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText("QuantDash", P + 54, 84);
  ctx.fillStyle = "#8b929c";
  ctx.font = `400 20px ${mono}`;
  ctx.textAlign = "right";
  ctx.fillText("QSCAN REPORT", W - P, 84);
  ctx.textAlign = "left";

  ctx.fillStyle = "#24272e";
  ctx.fillRect(P, 124, W - 2 * P, 1);

  ctx.fillStyle = "#8b929c";
  ctx.font = `400 19px ${mono}`;
  ctx.fillText("EXPOSURE CLASSIFICATION", P, 180);
  ctx.fillStyle = accent;
  ctx.font = `500 62px ${sans}`;
  ctx.fillText(r.classification.label, P - 2, 250);

  ctx.fillStyle = "#f4f4f5";
  ctx.font = `400 27px ${sans}`;
  let y = 306;
  for (const line of wrap(ctx, r.summary, W - 2 * P - 240).slice(0, 3)) {
    ctx.fillText(line, P, y);
    y += 40;
  }

  y = Math.max(y + 26, 430);
  ctx.fillStyle = "#24272e";
  ctx.fillRect(P, y - 34, W - 2 * P, 1);

  const rows: [string, string, boolean][] = [
    ["Address", r.address, true],
    ["Network", NETWORK_LABEL[r.network], false],
    ["Address type", r.addressType.label, false],
    ["Algorithm", r.algorithm.name, false],
    ...r.evidence.slice(0, 2).map((e): [string, string, boolean] => [e.label, e.value, !!e.mono]),
    ["Scanned", utc(r.scannedAt), true],
  ];
  const labelW = 330;
  for (const [k, v, isMono] of rows) {
    if (y > H - 150) break;
    ctx.fillStyle = "#8b929c";
    ctx.font = `400 21px ${sans}`;
    ctx.fillText(wrap(ctx, k, labelW - 20)[0], P, y);
    ctx.fillStyle = "#f4f4f5";
    ctx.font = isMono ? `400 20px ${mono}` : `400 21px ${sans}`;
    const lines = wrap(ctx, v, W - 2 * P - labelW, isMono).slice(0, 2);
    lines.forEach((l, i) => ctx.fillText(l, P + labelW, y + i * 28));
    y += 28 * lines.length + 16;
  }

  ctx.fillStyle = "#24272e";
  ctx.fillRect(P, H - 118, W - 2 * P, 1);
  ctx.fillStyle = "#8b929c";
  ctx.font = `400 17px ${sans}`;
  wrap(ctx, `Public-key exposure is not present-day exploitability. ${REPORT_DISCLAIMER}`, W - 2 * P).slice(0, 2).forEach((l, i) => ctx.fillText(l, P, H - 78 + i * 26));

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode the PNG."))), "image/png"));
}
