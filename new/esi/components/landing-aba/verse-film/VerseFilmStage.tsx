"use client";

import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";
import { FashionGridDesktop } from "@/components/landing-aba/fashion-collab/FashionGridDesktop";

/** A still of the Blender clip. The moving version is on Sneak Peek. */
export function VerseFilmStage() {
  return (
    <div className="esi-vf-stage">
      <div className="esi-fc-stage is-docked esi-vf-machine">
        <FashionGridDesktop gridReveal={1} desktopForm={1} title="Blender">
          <div className="esi-vf-screen">
            <img
              className="esi-vf-poster"
              src={DOUD_CLIPS.blender.poster}
              alt={DOUD_CLIPS.blender.label}
            />
          </div>
        </FashionGridDesktop>
      </div>
    </div>
  );
}
