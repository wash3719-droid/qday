"use client";

/** A link that scrolls to and focuses a form control. */
export function FocusLink({ targetId, className, children }: { targetId: string; className?: string; children: React.ReactNode }) {
  return (
    <a
      href={`#${targetId}`}
      className={className}
      onClick={(e) => {
        const el = document.getElementById(targetId);
        if (!el) return;
        e.preventDefault();
        el.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        el.focus({ preventScroll: true });
      }}
    >
      {children}
    </a>
  );
}
