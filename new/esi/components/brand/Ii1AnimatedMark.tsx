import "@/app/ii1-mark.css";

export type Ii1MarkMode = "hero" | "compact" | "still";

type Props = {
  className?: string;
  /**
   * hero: welcome, full loop.
   * compact: feed chrome, play once then rest.
   * still: static lockup (favicon surfaces, reduced-motion fallback).
   */
  mode?: Ii1MarkMode;
  /** @deprecated use mode="compact" */
  compact?: boolean;
};

/**
 * II.I living mark. Only four actors: I₁, I₂, lime ·, I₃.
 *
 * Walk (hurried; · last) → bully (try start → between → settle middle)
 * → lean (talk / laugh; · carries mood) → comment (· visits as reply pill)
 * → design (tip join → snake line → gather triangle; · scrubs) → rest.
 *
 * Lime period only. No glow, no extra drawings.
 */
export function Ii1AnimatedMark({ className = "", mode, compact = false }: Props) {
  const resolved: Ii1MarkMode = mode ?? (compact ? "compact" : "hero");
  const cls = [
    "ii1-live",
    resolved === "compact" ? "ii1-live--compact" : "",
    resolved === "still" ? "ii1-live--still" : "",
    resolved === "hero" ? "ii1-live--hero" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <svg className={cls} viewBox="0 0 480 300" role="img" aria-label="II.I">
      <g className="ii1-live__char ii1-live__char--a">
        <rect className="ii1-live__i" x="171" y="76" width="20" height="100" rx="3.5" />
      </g>
      <g className="ii1-live__char ii1-live__char--b">
        <rect className="ii1-live__i" x="209" y="76" width="20" height="100" rx="3.5" />
      </g>
      <rect className="ii1-live__dot" x="247" y="160" width="16" height="16" rx="4" />
      <g className="ii1-live__char ii1-live__char--c">
        <rect className="ii1-live__i" x="281" y="76" width="20" height="100" rx="3.5" />
      </g>
    </svg>
  );
}
