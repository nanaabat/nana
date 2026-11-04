"use client";

import { DoudFilm } from "@/components/doud-film/DoudFilm";
import { LandingTimeMachine } from "@/components/landing-aba/LandingTimeMachine";
import type { DoudFilmId } from "@/lib/doud-film/clips";

type Props = {
  clip: DoudFilmId;
  playId?: number;
  tapeIndex?: number;
};

/** Existing circular Time Machine, with Doud in the middle of the dial. */
export function DoudMachine({ clip, playId = 0, tapeIndex = 0 }: Props) {
  return (
    <div className="esi-doud-machine">
      <LandingTimeMachine
        quiet
        tapeIndex={tapeIndex}
        center={<DoudFilm clip={clip} playId={playId} />}
      />
    </div>
  );
}
