export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <rect x="1.25" y="1.25" width="11.5" height="11.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M9 9l5.5 5.5" stroke="var(--color-accent)" strokeWidth="1.75" strokeLinecap="square" />
      </svg>
      <span className="font-mono text-[14px] font-medium tracking-[0.18em]">QDAY</span>
    </span>
  );
}
