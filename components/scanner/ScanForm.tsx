"use client";

import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { parseAddress } from "@/lib/validation/address";
import { NETWORK_LABEL, type Network } from "@/types/scan";

type Choice = "auto" | Network;
const CHOICES: { id: Choice; label: string }[] = [
  { id: "auto", label: "Auto-detect" },
  { id: "bitcoin", label: "Bitcoin" },
  { id: "ethereum", label: "Ethereum" },
  { id: "solana", label: "Solana" },
];

export function ScanForm({ initialAddress = "", initialNetwork = "auto", busy = false, size = "bar" }: {
  initialAddress?: string;
  initialNetwork?: Choice;
  busy?: boolean;
  size?: "hero" | "bar";
}) {
  const router = useRouter();
  const id = useId();
  const [address, setAddress] = useState(initialAddress);
  const [network, setNetwork] = useState<Choice>(initialNetwork);
  const [error, setError] = useState<string | null>(null);

  const detected = useMemo(() => {
    const v = address.trim();
    if (!v) return null;
    const r = parseAddress(v, network === "auto" ? undefined : network);
    return r.ok ? r.parsed : null;
  }, [address, network]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const r = parseAddress(address, network === "auto" ? undefined : network);
    if (!r.ok) {
      setError(r.message);
      return;
    }
    setError(null);
    const q = new URLSearchParams({ address: r.parsed.address });
    if (network !== "auto") q.set("network", network);
    // The timestamp forces a fresh request when the same address is scanned again.
    q.set("t", Date.now().toString(36));
    router.push(`/scan?${q.toString()}`);
  }

  const h = size === "hero" ? "h-12" : "h-11";

  return (
    <form onSubmit={submit} noValidate aria-label="Scan an address">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={`${id}-addr`} className="sr-only">Wallet address</label>
        <input
          id={`${id}-addr`}
          name="address"
          value={address}
          onChange={(e) => {
            setAddress(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Enter a Bitcoin, Ethereum or Solana address"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={`${id}-hint`}
          className={`${h} min-w-0 flex-1 rounded-sm border bg-panel px-3.5 font-mono text-[13px] text-fg placeholder:font-sans placeholder:text-[14px] placeholder:text-dim focus:outline-none focus:ring-1 ${error ? "border-bad focus:ring-bad" : "border-line-strong focus:border-accent focus:ring-accent"}`}
        />
        <button
          type="submit"
          disabled={busy}
          className={`${h} inline-flex shrink-0 items-center justify-center gap-2 rounded-sm bg-accent px-5 text-[14px] font-medium text-white hover:bg-[#4079ff] disabled:cursor-wait disabled:opacity-60`}
        >
          {busy ? "Scanning" : "Scan Address"}
          <ArrowRight size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <fieldset className="flex flex-wrap items-center gap-1">
          <legend className="sr-only">Network</legend>
          {CHOICES.map((c) => (
            <label
              key={c.id}
              className={`cursor-pointer rounded-sm border px-2.5 py-1 text-[12px] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent-hi ${network === c.id ? "border-line-strong bg-raised text-fg" : "border-transparent text-muted hover:text-fg"}`}
            >
              <input type="radio" name="network" value={c.id} checked={network === c.id} onChange={() => { setNetwork(c.id); setError(null); }} className="sr-only" />
              {c.label}
            </label>
          ))}
        </fieldset>
        <p id={`${id}-hint`} role={error ? "alert" : undefined} className={`text-[12px] ${error ? "text-bad" : "text-muted"}`}>
          {error
            ? error
            : detected
              ? <>Recognised as <span className="text-fg">{NETWORK_LABEL[detected.network]}</span>{detected.network === "bitcoin" ? <span className="font-mono"> {detected.type.toUpperCase()}</span> : null}</>
              : "No wallet connection, account or signature required."}
        </p>
      </div>
    </form>
  );
}
