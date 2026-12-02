"use client";

import { VerseFilmStage } from "@/components/landing-aba/verse-film/VerseFilmStage";

/** One line, one Blender clip. */
export function LandingVerseFilm() {
  return (
    <section className="esi-landing__film esi-landing__film--verse is-still" aria-labelledby="verse-film-title">
      <div className="esi-vf-track" id="doud-verse">
        <div className="esi-vf-sticky">
          <h2 id="verse-film-title" className="esi-vf-headline">
            Doud thinks with you.
          </h2>
          <VerseFilmStage />
        </div>
      </div>
    </section>
  );
}
