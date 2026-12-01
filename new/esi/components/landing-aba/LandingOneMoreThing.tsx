"use client";

import "@/app/landing-one-more-thing.css";

const HEY = "/doud-clips/doud-hey-doud-inkscape-to-blender.mp4";
const MASCOT = "/doud-clips/doud-mascot-pearl-matte.mp4";

/**
 * Hey Doud, shown as the recording itself.
 * The section is one screen tall so the next part of the page is the next scroll.
 */
export function LandingOneMoreThing({ className = "" }: { className?: string }) {
  return (
    <section id="hey-doud" className={`esi-omt esi-omt--live ${className}`.trim()} aria-labelledby="omt-title">
      <div className="esi-omt__live">
        <video
          className="esi-omt__mascot"
          src={MASCOT}
          autoPlay
          muted
          loop
          playsInline
          aria-label="Doud, in pearl and matte"
        />
        <div className="esi-omt__live-copy">
          <p className="esi-omt__kicker">Hey Doud</p>
          <h2 id="omt-title">Wake Doud. Sketch it. Build it.</h2>
          <p>
            Say Hey Doud in the app you already have open. Doud sketches a 120 by 80 by 40 mm box,
            from Idea to Sketch to Review to Make. Build it, and Doud checks the size in Blender.
          </p>
        </div>
        <figure>
          <video className="esi-omt__film" src={HEY} controls playsInline preload="metadata" />
          <figcaption className="esi-omt__caption">
            Hey Doud in Inkscape. A 120 by 80 by 40 mm box, then Build it.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
