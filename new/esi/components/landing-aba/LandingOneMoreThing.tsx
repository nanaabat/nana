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
        <DoudClip {...DOUD_CLIPS.mascot} className="esi-omt__mascot" />
        <div className="esi-omt__live-copy">
          <p className="esi-omt__kicker">Hey Doud</p>
          <h2 id="omt-title">Hey Doud: from a rough idea to a reviewed, sized model.</h2>
          <p>
            Idea, Sketch, Review, Make. A 120 by 80 by 40 mm box. Build it, and the size is checked in
            Blender.
          </p>
        </div>
        <DoudClip {...DOUD_CLIPS.hey} className="esi-omt__film" />
      </div>
    </section>
  );
}
