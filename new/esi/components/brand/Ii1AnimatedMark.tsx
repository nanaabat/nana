"use client";

import { useEffect, useState } from "react";
import "@/app/ii1-mark.css";

export type Ii1MarkMode = "hero" | "compact" | "still";

type Props = {
  className?: string;
  /**
   * hero: welcome, full loop (restarts cleanly from off-stage).
   * compact: feed chrome, play once then rest.
   * still: static lockup.
   */
  mode?: Ii1MarkMode;
  /** @deprecated use mode="compact" */
  compact?: boolean;
};

/**
 * II.I living mark. Only four actors: I₁, I₂, lime ·, I₃.
 * Hero remounts each cycle so the walk always starts from the left edge.
 */
export function Ii1AnimatedMark({ className = "", mode, compact = false }: Props) {
  const resolved: Ii1MarkMode = mode ?? (compact ? "compact" : "hero");
  const [loopKey, setLoopKey] = useState(0);

  useEffect(() => {
    if (resolved !== "hero") return;
    const ms = 36000;
    const id = window.setInterval(() => {
      setLoopKey((k) => k + 1);
    }, ms);
    return () => window.clearInterval(id);
  }, [resolved]);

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
    <svg
      key={resolved === "hero" ? `ii1-hero-${loopKey}` : "ii1-mark"}
      className={cls}
      viewBox="0 0 480 300"
      role="img"
      aria-label="II.I"
    >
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
