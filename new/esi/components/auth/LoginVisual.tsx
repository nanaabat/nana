"use client";

import { useEffect, useState } from "react";
import { HIGHLIGHTS, HighlightVisual } from "@/components/landing/LandingHighlights";

const CYCLE_MS = 4800;

export function LoginVisual() {
  const [index, setIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    setReduceMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % HIGHLIGHTS.length);
    }, CYCLE_MS);
    return () => window.clearInterval(id);
  }, [reduceMotion]);

  const offering = HIGHLIGHTS[index];

  return (
    <div className="esi-auth__visual-inner">
      <div className="esi-auth__scene-stage" aria-hidden>
        {HIGHLIGHTS.map((item, i) => (
          <div
            key={item.id}
            className={`esi-auth__scene ${i === index ? "is-active" : ""}`}
            data-offering={item.id}
          >
            <HighlightVisual kind={item.id} />
          </div>
        ))}
      </div>

      <p className="esi-auth__visual-caption" aria-live="polite">
        <span className="esi-auth__visual-caption-dot" aria-hidden />
        <span className="esi-auth__visual-caption-headline">{offering.headline}</span>
        <span className="esi-auth__visual-caption-fine">{offering.fine}</span>
      </p>
    </div>
  );
}
