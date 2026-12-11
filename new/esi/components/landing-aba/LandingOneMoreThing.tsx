"use client";

import "@/app/landing-one-more-thing.css";
import { DoudClip } from "@/components/landing-aba/DoudClip";
import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";
import type { LandingVoice } from "@/lib/copy/physical-os";

/** Hey Doud. One film, easy to swap from DOUD_CLIPS.hey. */
export function LandingOneMoreThing({ className = "", voice = "doud" }: { className?: string; voice?: LandingVoice }) {
  return (
    <section id="hey-doud" className={`esi-omt esi-omt--live ${className}`.trim()} aria-labelledby="omt-title">
      <div className="esi-omt__live">
        <h2 id="omt-title">{voice === "esi-os" ? "Esi." : "Hey Doud."}</h2>
        <DoudClip {...DOUD_CLIPS.hey} className="esi-omt__film" />
      </div>
    </section>
  );
}
