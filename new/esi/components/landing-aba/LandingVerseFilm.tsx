"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { VerseFilmStage } from "@/components/landing-aba/verse-film/VerseFilmStage";
import { VersePhoneStack } from "@/components/landing-aba/verse-film/VersePhoneStack";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

/**
 * After Join Douds. Same device film as the timeline piece: one large screen
 * in the center, two smaller screens pop in.
 */
export function LandingVerseFilm() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0,
  );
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
    const next = clamp01(-rect.top / scrollable);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setProgress(reduce ? 1 : next);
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
    <section className="esi-landing__film esi-landing__film--fashion esi-landing__film--verse" aria-labelledby="verse-film-title">
      <div ref={trackRef} className="esi-landing__film-track esi-landing__film-track--fashion esi-vf-track" id="doud-verse">
        <div className="esi-landing__film-sticky">
          <h2 id="verse-film-title" className="esi-vf-headline">
            Different tools. One connected creation.
          </h2>
          <div className="esi-film-desk">
            <VerseFilmStage progress={ready ? progress : 0} />
          </div>
          <div className="esi-film-phone">
            <VersePhoneStack />
          </div>
          <p className="esi-vf-close">Your tools stay. Doud travels with your work.</p>
        </div>
      </div>
    </section>
  );
}
