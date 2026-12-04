/** Application-window frame for product previews. */
export function Frame({ path, note, children, className = "" }: { path: string; note?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-lg border border-line bg-panel ${className}`}>
      <div className="flex h-10 items-center justify-between gap-4 border-b border-line px-4">
        <span className="flex items-center gap-3 font-mono text-[11px] tracking-wide text-muted">
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="h-2 w-2 rounded-full border border-line-strong" />
            <span className="h-2 w-2 rounded-full border border-line-strong" />
            <span className="h-2 w-2 rounded-full border border-line-strong" />
          </span>
          {path}
        </span>
        {note && <span className="truncate font-mono text-[10.5px] uppercase tracking-[0.08em] text-dim">{note}</span>}
      </div>
      {children}
    </div>
  );
}
