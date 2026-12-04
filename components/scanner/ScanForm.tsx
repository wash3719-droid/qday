"use client";

import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
import { ArrowRight, ScanLine } from "lucide-react";
import { parseAddress } from "@/lib/validation/address";
import { NETWORK_LABEL, type Network } from "@/types/scan";

type Choice = "auto" | Network;
const CHOICES: { id: Choice; label: string }[] = [
  { id: "auto", label: "Auto-detect" },
  { id: "bitcoin", label: "Bitcoin" },
  { id: "ethereum", label: "Ethereum" },
  { id: "solana", label: "Solana" },
];

export function ScanForm({ initialAddress = "", initialNetwork = "auto", busy = false, size = "bar", inputId }: {
  initialAddress?: string;
  initialNetwork?: Choice;
  busy?: boolean;
  size?: "hero" | "bar";
  inputId?: string;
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

  const hero = size === "hero";

  return (
    <form onSubmit={submit} noValidate aria-label="Scan an address">
      <div className={`flex items-center gap-1.5 rounded-md border bg-panel/70 p-1.5 transition-colors focus-within:bg-panel ${error ? "border-bad" : "border-line-strong focus-within:border-fg/45"}`}>
        <ScanLine size={16} strokeWidth={1.5} className="ml-2.5 hidden shrink-0 text-dim sm:block" aria-hidden="true" />
        <label htmlFor={inputId ?? `${id}-addr`} className="sr-only">Wallet address</label>
        <input
          id={inputId ?? `${id}-addr`}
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
          className={`${hero ? "h-11" : "h-10"} min-w-0 flex-1 bg-transparent px-2.5 font-mono text-[13px] text-fg placeholder:font-sans placeholder:text-[14px] placeholder:text-dim focus:outline-none`}
        />
        <button type="submit" disabled={busy} className={`btn-primary ${hero ? "h-11" : "h-10"} inline-flex shrink-0 items-center justify-center gap-2 rounded-sm px-4 text-[13.5px] disabled:cursor-wait disabled:opacity-60`}>
          {busy ? "Scanning" : <><span className="sm:hidden">Scan</span><span className="hidden sm:inline">Scan Address</span></>}
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <fieldset className="flex flex-wrap items-center gap-0.5">
          <legend className="sr-only">Network</legend>
          {CHOICES.map((c) => (
            <label
              key={c.id}
              className={`cursor-pointer rounded-sm px-2.5 py-1.5 text-[12.5px] has-[:focus-visible]:outline has-[:focus-visible]:outline-1 has-[:focus-visible]:outline-accent ${network === c.id ? "bg-raised text-fg" : "text-muted hover:text-fg"}`}
            >
              <input type="radio" name="network" value={c.id} checked={network === c.id} onChange={() => { setNetwork(c.id); setError(null); }} className="sr-only" />
              {c.label}
            </label>
          ))}
        </fieldset>
        <p id={`${id}-hint`} role={error ? "alert" : undefined} className={`text-[12.5px] ${error ? "text-bad" : "text-muted"}`}>
          {error
            ? error
            : detected
              ? <>Recognised as <span className="text-fg">{NETWORK_LABEL[detected.network]}</span>{detected.network === "bitcoin" ? <span className="font-mono text-accent"> {detected.type.toUpperCase()}</span> : null}</>
              : "No wallet connection, account or signature required."}
        </p>
      </div>
    </form>
  );
}
