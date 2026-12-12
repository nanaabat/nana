"use client";

import { VerseFilmStage } from "@/components/landing-aba/verse-film/VerseFilmStage";
import type { LandingVoice } from "@/lib/copy/physical-os";

/** One line, one Blender clip. */
export function LandingVerseFilm({ voice = "doud" }: { voice?: LandingVoice }) {
  return (
    <section className="esi-landing__film esi-landing__film--verse is-still" aria-labelledby="verse-film-title">
      <div className="esi-vf-track" id="doud-verse">
        <div className="esi-vf-sticky">
          <h2 id="verse-film-title" className="esi-vf-headline">
            {voice === "esi-os" ? "Esi thinks with you." : "Doud thinks with you."}
          </h2>
          <VerseFilmStage />
        </div>
      </div>
    </section>
  );
}
