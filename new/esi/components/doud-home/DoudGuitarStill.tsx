"use client";

import { VerseFilmStage } from "@/components/landing-aba/verse-film/VerseFilmStage";

/** One still of the existing guitar film: Rhino guitar.3dm beside Illustrator guitar.ai. */
export function DoudGuitarStill() {
  return (
    <div className="doud-home__film" aria-label="Rhino guitar.3dm and Illustrator guitar.ai">
      <VerseFilmStage progress={1} />
    </div>
  );
}
