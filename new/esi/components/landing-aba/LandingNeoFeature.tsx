"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { NeoFeatureStage } from "@/components/landing-aba/neo-feature/NeoFeatureStage";
import { isLandingFreshLoad } from "@/lib/landing/landing-home-scroll";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

/** Bias so the first sticky frame is already past blank intro. */
function stageProgress(raw: number) {
  return clamp01(raw * 1.1 + 0.07);
}

/** Neo time-machine section between Chapters and Closer Look. */
export function LandingNeoFeature() {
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
    setProgress(stageProgress(clamp01(-rect.top / scrollable)));
  }, []);

  const scrollToBeat = useCallback(
    (fraction: number) => {
      const track = trackRef.current;
      if (!track) return;
      const scrollable = Math.max(0, track.offsetHeight - window.innerHeight);
      const y = window.scrollY + track.getBoundingClientRect().top + scrollable * fraction;
      window.scrollTo({ top: y, behavior: "auto" });
      requestAnimationFrame(updateProgress);
    },
    [updateProgress],
  );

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

  useEffect(() => {
    if (!ready) return;

    const run = () => {
      updateProgress();
      /* Always honor deep-link: even on fresh load (otherwise hash lands on a blank intro frame). */
      if (window.location.hash === "#neo-compare" || window.location.hash === "#story-fork") {
        /* Mid-scrub so the purple-screen story is visibly on (not blank intro / compare). */
        scrollToBeat(isLandingFreshLoad() ? 0.38 : 0.42);
      }
    };
    run();
    const t = window.setTimeout(run, 120);
    const t2 = window.setTimeout(run, 480);
    const t3 = window.setTimeout(run, 900);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [ready, updateProgress, scrollToBeat]);

  return (
    <section
      className="esi-landing__neo-feature"
      id="neo-compare"
      aria-labelledby="neo-compare-title"
    >
      <div ref={trackRef} className="esi-landing__neo-feature-track">
        <div className="esi-landing__neo-feature-sticky">
          <h2 id="neo-compare-title" className="sr-only">
            Your time machine. Same Doud model world from storyboard through CAD to final cinematic, then compare golden hour and snow.
          </h2>
          <NeoFeatureStage progress={ready ? progress : 0.12} />
        </div>
      </div>
    </section>
  );
}
