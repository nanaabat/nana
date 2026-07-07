"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FashionCollabStage } from "@/components/landing-aba/fashion-collab/FashionCollabStage";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

/**
 * Fashion film — sketch → desktop; then James's laptop joins from the left.
 * Progress is scroll-driven through the full film track (no hash skip).
 */
export function LandingFilm() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);

  const updateProgress = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const scrollable = track.offsetHeight - window.innerHeight;
    if (scrollable <= 8) {
      setProgress(1);
      return;
    }
    setProgress(clamp01(-rect.top / scrollable));
  }, []);

  useEffect(() => {
    setReady(true);
    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, [updateProgress]);

  return (
    <section className="esi-landing__film esi-landing__film--fashion" aria-labelledby="film-title">
      <div ref={trackRef} className="esi-landing__film-track esi-landing__film-track--fashion" id="story-flow">
        <div className="esi-landing__film-sticky">
          <h2 id="film-title" className="sr-only">
            You sketch the tops. James sketches the bottoms. ESI merges two timelines into one collection.
          </h2>
          <FashionCollabStage progress={ready ? progress : 0} />
        </div>
      </div>
    </section>
  );
}
