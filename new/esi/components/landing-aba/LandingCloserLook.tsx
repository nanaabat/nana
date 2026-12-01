"use client";

import { LandingAppleLead } from "@/components/landing-aba/LandingAppleLead";

/**
 * Closer look slot: the same Doud film as the "No saving copies" note.
 */
export function LandingCloserLook() {
  return (
    <section className="esi-landing__closer esi-closer-apple" id="closer" aria-label="Take a closer look at Doud">
      <div className="mx-auto w-full max-w-6xl px-6 md:px-10">
        <div className="esi-landing__section-intro">
          <LandingAppleLead strong="Take a closer look at Doud." />
        </div>

        <div className="esi-closer-apple__shell esi-closer-doud-video">
          <video
            className="esi-closer-doud-video__media"
            src="/doud-clips/doud-freecad-sketch-on-chair.mp4"
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            aria-label="Take a closer look at Doud"
          />
        </div>
      </div>
    </section>
  );
}
