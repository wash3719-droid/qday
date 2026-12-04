"use client";

import { useState } from "react";
import { Check, FileLock2, KeyRound, Lock, Play, Waypoints } from "lucide-react";
import { Frame } from "./Frame";

const NODES = [
  { t: "Public key", s: "ML-KEM-768, 1,184 bytes", Icon: KeyRound },
  { t: "Encapsulation", s: "Fresh 32-byte shared secret", Icon: Waypoints },
  { t: "Encryption", s: "AES-256-GCM, authenticated", Icon: Lock },
  { t: "Encrypted file", s: "Versioned .qdv package", Icon: FileLock2 },
];
const SAMPLE = "Preparing crypto for the quantum era.";

interface Line { text: string; ms: number | null }

/** Flow diagram plus a real encryption run in this tab, using the same code as QVault. */
export function VaultDemo() {
  const [reached, setReached] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    setLines([]);
    setReached(0);
    const log: Line[] = [];
    const push = (text: string, ms: number | null) => { log.push({ text, ms }); setLines([...log]); };
    try {
      const v = await import("@/lib/cryptography/vault");
      const t0 = performance.now();
      const kp = v.generateKeyPair();
      push(`Generated key pair, fingerprint ${await v.fingerprint(kp.publicKey)}`, performance.now() - t0);
      setReached(1);
      const pkg = await v.encrypt(new TextEncoder().encode(SAMPLE), { type: "text", created: new Date().toISOString() }, kp.publicKey, (s, ms) => {
        push(s, ms);
        setReached((r) => Math.min(3, r + 1));
      });
      push(`Package: ${pkg.length.toLocaleString("en-US")} bytes, begins ${Array.from(pkg.subarray(0, 8), (b) => b.toString(16).padStart(2, "0")).join(" ")}`, null);
      setReached(4);
      const t1 = performance.now();
      const out = await v.decrypt(pkg, kp.secretKey);
      const same = new TextDecoder().decode(out.content) === SAMPLE;
      push(same ? "Decrypted with the private key and matched the original" : "Round trip mismatch", performance.now() - t1);
    } catch (e) {
      setError(`This browser could not run the demo: ${(e as Error).message}`);
    }
    setBusy(false);
  }

  return (
    <div>
      <ol className="grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-4">
        {NODES.map(({ t, s, Icon }, i) => {
          const on = reached > i;
          return (
            <li key={t} className="relative bg-bg p-5">
              <div className="flex items-center justify-between">
                <Icon size={17} strokeWidth={1.4} className={on ? "text-accent" : "text-muted"} aria-hidden="true" />
                <span className="font-mono text-[10.5px] text-dim">{on ? <Check size={13} className="text-ok" aria-label="completed" /> : `0${i + 1}`}</span>
              </div>
              <p className="mt-5 text-[15px]">{t}</p>
              <p className="mt-1 text-[12.5px] text-muted">{s}</p>
              {i < NODES.length - 1 && (
                <svg className="absolute -right-[7px] top-[26px] z-10 hidden md:block" width="14" height="10" viewBox="0 0 14 10" aria-hidden="true">
                  <path d="M0 5h12M8 1l4 4-4 4" fill="none" stroke={on ? "var(--color-accent)" : "var(--color-line-strong)"} strokeWidth="1.2" />
                </svg>
              )}
            </li>
          );
        })}
      </ol>

      <Frame path="quantdash / vault" note="Runs locally in this tab" className="mt-5">
        <div className="grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="border-b border-line p-5 sm:p-6 md:border-b-0 md:border-r">
            <p className="caption">Message</p>
            <p className="mt-3 rounded-sm border border-line bg-bg px-3 py-2.5 text-[14px]">{SAMPLE}</p>
            <button type="button" onClick={run} disabled={busy} className="btn-ghost mt-4 inline-flex h-10 items-center gap-2 rounded-sm px-3.5 text-[13.5px] disabled:cursor-wait disabled:opacity-60">
              <Play size={13} aria-hidden="true" />
              {busy ? "Running" : lines.length ? "Run again" : "Encrypt it in this tab"}
            </button>
            <p className="mt-4 text-[12px] leading-relaxed text-dim">A throwaway key pair is generated, used once and discarded. Nothing is sent anywhere.</p>
          </div>
          <div className="p-5 sm:p-6" aria-live="polite">
            <p className="caption">Status</p>
            {error ? (
              <p role="alert" className="mt-3 text-[13px] text-bad">{error}</p>
            ) : lines.length === 0 ? (
              <p className="mt-3 text-[13px] text-dim">Idle. Each cryptographic step appears here with its measured time.</p>
            ) : (
              <ol className="mt-3 space-y-2">
                {lines.map((l, i) => (
                  <li key={i} className="q-enter grid grid-cols-[10px_1fr_auto] items-baseline gap-2.5 text-[13px]">
                    <span className="h-1.5 w-1.5 translate-y-[-2px] rounded-full bg-ok" />
                    <span className="min-w-0 break-words">{l.text}</span>
                    <span className="font-mono text-[11.5px] text-dim">{l.ms !== null ? `${l.ms.toFixed(1)} ms` : ""}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </Frame>
    </div>
  );
}
