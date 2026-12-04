"use client";

import { DoudClip } from "@/components/landing-aba/DoudClip";
import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";
import { FashionGridDesktop } from "@/components/landing-aba/fashion-collab/FashionGridDesktop";

/** Blender monitor. Placeholder clip until the full-length demo replaces it. */
export function VerseFilmStage() {
  return (
    <div className="esi-vf-stage">
      <div className="esi-fc-stage is-docked esi-vf-machine">
        <FashionGridDesktop gridReveal={1} desktopForm={1} title="Blender">
          <div className="esi-vf-screen">
            <DoudClip {...DOUD_CLIPS.blender} play="near" />
          </div>
        </FashionGridDesktop>
      </div>
    </div>
  );
}
