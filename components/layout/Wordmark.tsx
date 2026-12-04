export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <path d="M11.2 11.2l5.3 5.3" stroke="var(--color-accent)" strokeWidth="1.6" strokeLinecap="square" />
        <circle cx="8" cy="8" r="1.1" fill="currentColor" />
      </svg>
      <span className="font-mono text-[14px] font-medium tracking-[0.2em]">QDAY</span>
    </span>
  );
}
