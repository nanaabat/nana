"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { VerseFilmStage } from "@/components/landing-aba/verse-film/VerseFilmStage";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

/**
 * Tools film. One guitar moves through Rhino, Illustrator, and back to Rhino.
 * The finale is Doud between the two versions.
 */
export function LandingVerseFilm() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [reduce, setReduce] = useState(false);
  const [ready, setReady] = useState(false);

  const updateProgress = useCallback(() => {
    const track = trackRef.current;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReduce(still);
    if (!track || still) return;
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
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    media.addEventListener("change", updateProgress);
    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
      media.removeEventListener("change", updateProgress);
    };
  }, [updateProgress]);

  return (
    <section className={`esi-landing__film esi-landing__film--verse${reduce ? " is-still" : ""}`} aria-labelledby="verse-film-title">
      <div ref={trackRef} className="esi-vf-track" id="doud-verse">
        <div className="esi-vf-sticky">
          <h2 id="verse-film-title" className="esi-vf-headline">
            Different tools. One connected creation.
          </h2>
          <VerseFilmStage progress={ready ? progress : 0} reduce={reduce} />
          <p className="esi-vf-close">Your tools stay. Doud travels with your work.</p>
        </div>
      </div>
    </section>
  );
}
