import type { Metadata } from "next";
import { Suspense } from "react";
import { ScanWorkspace } from "@/components/scanner/ScanWorkspace";

export const metadata: Metadata = {
  title: "QScan",
  description: "Check whether a Bitcoin, Ethereum or Solana address has published its public key, using live chain data.",
};

export default function Page() {
  return (
    <div className="wrap py-10 md:py-14">
      <p className="caption">Wallet exposure intelligence</p>
      <h1 className="mt-3 text-[30px] font-medium leading-tight tracking-tight">QScan</h1>
      <p className="mt-3 max-w-[64ch] text-[15px] text-muted">
        Paste a public address to see whether its public key is already on-chain. QScan reads live data, shows the evidence, and never asks for a wallet connection.
      </p>
      <div className="mt-8">
        <Suspense fallback={<div className="h-11 rounded-sm border border-line bg-panel" />}>
          <ScanWorkspace />
        </Suspense>
      </div>
    </div>
  );
}
