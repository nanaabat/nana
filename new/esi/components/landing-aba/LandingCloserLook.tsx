"use client";

import { LandingAppleLead } from "@/components/landing-aba/LandingAppleLead";

/**
 * Closer look slot: the Doud film, same place and fillet as the old white card.
 */
export function LandingCloserLook() {
  return (
    <section className="esi-landing__closer esi-closer-apple" id="closer" aria-label="Take a closer look">
      <div className="mx-auto w-full max-w-6xl px-6 md:px-10">
        <div className="esi-landing__section-intro">
          <LandingAppleLead
            strong="Take a closer look."
            soft="Every tool in the Chronicle. Zoom in, explore, and see how your project evolves."
          />
        </div>

        <div className="esi-closer-apple__shell esi-closer-doud-video">
          <video
            className="esi-closer-doud-video__media"
            src="/video-of-doud.mp4"
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            aria-label="Doud"
          />
        </div>
      </div>
    </section>
  );
}
