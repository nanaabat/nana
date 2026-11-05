"use client";

import { useEffect, useState } from "react";
import { LandingTimeMachine } from "@/components/landing-aba/LandingTimeMachine";
import { BracketLink } from "@/components/time-machine-game/BracketControl";
import { DoudReaction } from "@/components/time-machine-game/DoudReaction";
import { HOMEPAGE_CHALLENGE, INTRO_BEATS, INTRO_CTA_MS, INTRO_DOUD_MS } from "@/lib/time-machine-game/challenges";
import { useMarketingStill } from "@/lib/theme/use-marketing-still";

export function TimeTravelIntro() {
  const still = useMarketingStill();
  const [index, setIndex] = useState<number>(0);
  const [showDoud, setShowDoud] = useState(false);
  const [showCta, setShowCta] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || still) {
      setIndex(1);
      setShowDoud(true);
      setShowCta(true);
      return;
    }
    const started = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const elapsed = now - started;
      let next: number = INTRO_BEATS[0].index;
      for (const beat of INTRO_BEATS) {
        if (elapsed >= beat.atMs) next = beat.index;
      }
      setIndex(next);
      setShowDoud(elapsed >= INTRO_DOUD_MS);
      setShowCta(elapsed >= INTRO_CTA_MS);
      if (elapsed < INTRO_CTA_MS + 400) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [still]);

  return (
    <div className="esi-tm-game">
      <div className="esi-tm-stage">
        <LandingTimeMachine
          quiet
          puzzle={{
            index,
            forms: HOMEPAGE_CHALLENGE.nodes.map((node) => node.form),
            stamps: HOMEPAGE_CHALLENGE.nodes.map((node) => node.stamp),
          }}
        />
      </div>
      {showDoud ? <DoudReaction /> : <span className="esi-tm-doud-slot" aria-hidden />}
      {showCta ? (
        <div className="esi-tm-found">
          <p>Think you can beat Doud?</p>
          <BracketLink href="/time-travel/play/join">Let&apos;s Play</BracketLink>
        </div>
      ) : (
        <p className="sr-only">The Time Machine is turning.</p>
      )}
    </div>
  );
}
