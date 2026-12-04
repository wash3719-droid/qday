"use client";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="wrap py-24">
      <h1 className="text-[24px] font-medium">This page failed to render</h1>
      <p className="mt-3 max-w-[60ch] text-[14px] text-muted">An unexpected error occurred in the interface. No scan data was altered or substituted.</p>
      <button type="button" onClick={reset} className="mt-6 h-10 rounded-sm bg-accent px-4 text-[14px] font-medium text-white hover:bg-[#4079ff]">
        Reload this view
      </button>
    </div>
  );
}
