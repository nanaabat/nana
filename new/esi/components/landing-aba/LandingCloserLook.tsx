"use client";

import { DoudClip } from "@/components/landing-aba/DoudClip";
import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";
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
          <DoudClip {...DOUD_CLIPS.freecad} className="esi-closer-doud-video__media" />
        </div>
      </div>
    </section>
  );
}
