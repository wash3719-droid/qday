import type { Metadata } from "next";
import { Suspense } from "react";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { ScanWorkspace } from "@/components/scanner/ScanWorkspace";

export const metadata: Metadata = {
  title: "QScan",
  description: "Check whether a Bitcoin, Ethereum or Solana address has published its public key, using live chain data.",
};

export default function Page() {
  return (
    <PlatformShell label="Wallet exposure intelligence" title="QScan" intro="Paste a public address to see whether its public key is already on-chain. QScan reads live data, shows the evidence, and never asks for a wallet connection.">
      <Suspense fallback={<div className="h-[52px] rounded-md border border-line bg-panel" />}>
        <ScanWorkspace />
      </Suspense>
    </PlatformShell>
  );
}
