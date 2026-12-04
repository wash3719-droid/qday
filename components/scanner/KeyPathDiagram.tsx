import type { ScanResult } from "@/types/scan";

function derivation(r: ScanResult): string {
  if (r.network === "ethereum") return "Keccak-256, last 20 bytes";
  if (r.network === "solana") return "none: base58 encoding only";
  switch (r.addressType.code) {
    case "p2pkh":
    case "p2wpkh":
      return "SHA-256 then RIPEMD-160";
    case "p2sh":
      return "script, SHA-256 then RIPEMD-160";
    case "p2wsh":
      return "script, SHA-256";
    case "p2tr":
      return "none: bech32m encoding only";
    default:
      return "undetermined";
  }
}

const KEY_TEXT: Record<ScanResult["keyState"], { title: string; body: string; tone: "warn" | "ok" | "dim" }> = {
  revealed: { title: "Published", body: "Recoverable from a signature or spend already on-chain.", tone: "warn" },
  is_address: { title: "Published", body: "The address itself carries the key.", tone: "warn" },
  hashed: { title: "Not published", body: "Only a hash of it is on-chain.", tone: "ok" },
  no_key: { title: "None", body: "This account is controlled by code, not by a key pair.", tone: "dim" },
  unknown: { title: "Undetermined", body: "The retrieved data does not settle this.", tone: "dim" },
};

function Node({ name, title, body, tone, dashed }: { name: string; title: string; body: string; tone: "warn" | "ok" | "dim" | "fg"; dashed?: boolean }) {
  const color = tone === "warn" ? "text-warn" : tone === "ok" ? "text-ok" : tone === "dim" ? "text-muted" : "text-fg";
  const border = tone === "warn" ? "border-warn/50" : "border-line-strong";
  return (
    <div className={`rounded-sm border ${border} ${dashed ? "border-dashed" : ""} bg-bg px-3.5 py-3`}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] text-fg">{name}</span>
        <span className={`font-mono text-[11px] uppercase tracking-wider ${color}`}>{title}</span>
      </div>
      <p className="mt-1 text-[12px] leading-snug text-muted">{body}</p>
    </div>
  );
}

function Link({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 py-1.5 pl-5">
      <svg width="8" height="26" viewBox="0 0 8 26" aria-hidden="true">
        <path d="M4 0v22M1 19l3 4 3-4" fill="none" stroke="var(--color-line-strong)" strokeWidth="1.2" />
      </svg>
      <span className="font-mono text-[11px] text-dim">{label}</span>
    </div>
  );
}

/** Shows which links of the private key → public key → address chain are public for this result. */
export function KeyPathDiagram({ result }: { result: ScanResult }) {
  const k = KEY_TEXT[result.keyState];
  const noKey = result.keyState === "no_key";
  const publicKey = result.keyState === "revealed" || result.keyState === "is_address";
  return (
    <figure aria-label="Key derivation path and what is public">
      <Node name="Private key" title={noKey ? "None" : "Never published"} body={noKey ? "No private key exists for this address." : "Stays with the owner. This is what an attacker would need to compute."} tone="dim" dashed />
      <Link label={noKey ? "not applicable" : "elliptic-curve multiplication (one-way classically)"} />
      <Node name="Public key" title={k.title} body={k.body} tone={k.tone} dashed={!publicKey} />
      <Link label={noKey ? "not applicable" : derivation(result)} />
      <Node name="Address" title="Public" body="Visible to anyone, on-chain and wherever it has been shared." tone="fg" />
      <figcaption className="mt-4 border-l border-line-strong pl-3 text-[12px] leading-snug text-muted">
        {publicKey
          ? "Shor's algorithm takes a public key as input. With the key published, the first arrow is the only barrier, and it is the one a large fault-tolerant quantum computer would remove."
          : noKey
            ? "There is no key path to attack here. Exposure depends on the accounts that control this one."
            : result.keyState === "hashed"
              ? "With the key unpublished, an attacker would first have to invert a hash function, which Shor's algorithm does not do."
              : "QuantDash could not place the public key on this path from the data it retrieved."}
      </figcaption>
    </figure>
  );
}
