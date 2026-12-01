"use client";

import { DoudClip } from "@/components/landing-aba/DoudClip";
import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";
import { FashionGridDesktop } from "@/components/landing-aba/fashion-collab/FashionGridDesktop";
import { FashionJamesDesktop } from "@/components/landing-aba/fashion-collab/FashionJamesDesktop";
import type { CSSProperties } from "react";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function seg(progress: number, a: number, b: number) {
  return clamp01((progress - a) / (b - a));
}

type Props = {
  progress: number;
};

const ACT1_END = 0.32;
const ACT2_END = 0.82;

/**
 * Higgsfield couture stills + site scroll choreography.
 * Dresses sketch-reveal, then James shoes sketch-reveal, then merge on BOTH screens.
 */
export function FashionCollabStageDark({ progress }: Props) {
  const p = progress;

  const act1 = clamp01(p / ACT1_END);
  const act2 = seg(p, ACT1_END, ACT2_END);
  const act3 = seg(p, ACT2_END, 1);

  const gridReveal = seg(act1, 0.18, 0.38);
  const desktopForm = seg(act1, 0.32, 0.68);
  const dock = seg(act1, 0.42, 0.86);

  const dressesDraw = seg(act1, 0.35, 1);
  const jamesEnter = seg(act2, 0.04, 0.26);
  const shoesDraw = seg(act2, 0.2, 0.58);
  const shoesHold = seg(act2, 0.58, 1);
  const allShoesOnJames = shoesDraw >= 0.99 || shoesHold > 0.01;

  const devicesJoin = allShoesOnJames ? seg(act3, 0.1, 0.38) : 0;
  const transfer = allShoesOnJames ? seg(act3, 0.42, 0.86) : 0;
  const mergeDone = allShoesOnJames ? seg(act3, 0.84, 1) : 0;

  const captionJames = clamp01(
    (seg(act2, 0.1, 0.3) + shoesHold * 0.7) * (1 - seg(act3, 0.52, 0.88)),
  );
  const captionMerge = allShoesOnJames ? seg(act3, 0.56, 0.92) : 0;

  const jamesVisible = jamesEnter > 0.04;
  const showComplete = transfer > 0.12;
  const transferActive = transfer > 0.06;
  const inShoesHold =
    allShoesOnJames && (shoesHold > 0.06 || (act3 > 0.02 && transfer < 0.06)) && !transferActive;

  const jamesShoesProgress = act3 > 0.02 && !transferActive ? 1 : shoesDraw;
  const completeProgress = Math.max(transfer, mergeDone);
  const dressesProgress = Math.max(dressesDraw, dock > 0.9 ? 1 : 0);

  const style = {
    "--fc-dock": dock,
    "--fc-desktop-form": desktopForm,
    "--fc-grid-reveal": gridReveal,
    "--fc-james-enter": jamesEnter,
    "--fc-devices-join": devicesJoin,
    "--fc-transfer": transfer,
    "--fc-merge-done": mergeDone,
    "--fc-bottoms-hold": shoesHold,
    "--fc-bottoms-draw": shoesDraw,
  } as CSSProperties;

  const captionTops = clamp01(1 - captionJames - captionMerge);

  const stageClass = [
    "esi-fc-stage",
    dock > 0.72 ? "is-docked" : "",
    jamesVisible ? "is-collab" : "",
    inShoesHold ? "is-bottoms-hold" : "",
    transferActive ? "is-transfer" : "",
    mergeDone > 0.55 ? "is-merged" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={stageClass} style={style}>
      <p className="esi-fc-film-caption esi-fc-film-caption--tops" style={{ opacity: captionTops }}>
        <span className="esi-fc-film-caption__strong">Doud draws on the chair.</span>{" "}
        <span className="esi-fc-film-caption__soft">In FreeCAD. On the model already open.</span>
      </p>
      <p className="esi-fc-film-caption esi-fc-film-caption--james" style={{ opacity: captionJames }}>
        <span className="esi-fc-film-caption__strong">Hey Doud.</span>{" "}
        <span className="esi-fc-film-caption__soft">It sketches a 120 by 80 by 40 mm box in Inkscape.</span>
      </p>
      <p className="esi-fc-film-caption esi-fc-film-caption--merge" style={{ opacity: captionMerge }}>
        <span className="esi-fc-film-caption__strong">Build it.</span>{" "}
        <span className="esi-fc-film-caption__soft">Doud checks the size in Blender.</span>
      </p>

      <FashionGridDesktop
        gridReveal={gridReveal}
        desktopForm={desktopForm}
        title={mergeDone > 0.5 ? "Blender" : "FreeCAD"}
      >
        <div className="esi-fc-sketch-dock">
          <DoudClip {...(showComplete ? DOUD_CLIPS.hey : DOUD_CLIPS.freecad)} />
        </div>
      </FashionGridDesktop>

      {jamesVisible ? (
        <FashionJamesDesktop
          enter={jamesEnter}
          join={devicesJoin}
          hold={shoesHold}
          title="Inkscape"
        >
          <div className="esi-fc-james-sketch-stack">
            <DoudClip {...DOUD_CLIPS.hey} />
          </div>
        </FashionJamesDesktop>
      ) : null}
    </div>
  );
}
