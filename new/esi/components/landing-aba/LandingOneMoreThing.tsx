"use client";

import "@/app/landing-one-more-thing.css";
import { DoudClip } from "@/components/landing-aba/DoudClip";
import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";

/**
 * Hey Doud, shown as the recording itself.
 * The mascot sits beside the copy. The film is the app run.
 */
export function LandingOneMoreThing({ className = "" }: { className?: string }) {
  return (
    <section id="hey-doud" className={`esi-omt esi-omt--live ${className}`.trim()} aria-labelledby="omt-title">
      <div className="esi-omt__live">
        <div className="esi-omt__live-copy">
          <p className="esi-omt__kicker">Hey Doud</p>
          <h2 id="omt-title">Hey Doud.</h2>
        </div>
        <DoudClip {...DOUD_CLIPS.hey} className="esi-omt__film" />
      </div>
    </section>
  );
}
