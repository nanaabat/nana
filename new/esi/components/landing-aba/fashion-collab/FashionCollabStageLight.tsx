"use client";

import { FashionBottomsSketch } from "@/components/landing-aba/fashion-collab/FashionBottomsSketch";
import { FashionEditorialSketchLight } from "@/components/landing-aba/fashion-collab/FashionEditorialSketchLight";
import { FashionGridDesktop } from "@/components/landing-aba/fashion-collab/FashionGridDesktop";
import { FashionJamesDesktop } from "@/components/landing-aba/fashion-collab/FashionJamesDesktop";
import { FashionMergedSketchLight } from "@/components/landing-aba/fashion-collab/FashionMergedSketchLight";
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
 * Act 1 — tops dock on your desktop.
 * Act 2 — James's desktop; bottoms scroll-draw (all 3) then hold.
 * Act 3 — devices meet → transfer → full looks on both screens.
 */
export function FashionCollabStageLight({ progress }: Props) {
  const p = progress;

  const act1 = clamp01(p / ACT1_END);
  const act2 = seg(p, ACT1_END, ACT2_END);
  const act3 = seg(p, ACT2_END, 1);

  const gridReveal = seg(act1, 0.18, 0.38);
  const desktopForm = seg(act1, 0.32, 0.68);
  const dock = seg(act1, 0.42, 0.86);

  const jamesEnter = seg(act2, 0.04, 0.26);
  const bottomsDraw = seg(act2, 0.2, 0.58);
  const bottomsHold = seg(act2, 0.58, 1);
  const allBottomsOnJames = bottomsDraw >= 0.99 || bottomsHold > 0.01;

  const devicesJoin = allBottomsOnJames ? seg(act3, 0.1, 0.38) : 0;
  const transfer = allBottomsOnJames ? seg(act3, 0.42, 0.86) : 0;
  const mergeDone = allBottomsOnJames ? seg(act3, 0.84, 1) : 0;

  const captionJames = clamp01(
    (seg(act2, 0.1, 0.3) + bottomsHold * 0.7) * (1 - seg(act3, 0.52, 0.88)),
  );
  const captionMerge = allBottomsOnJames ? seg(act3, 0.56, 0.92) : 0;

  const jamesVisible = jamesEnter > 0.04;
  const jamesFullLook = mergeDone > 0.35;
  const desktopFullLook = transfer > 0.12;
  const transferActive = transfer > 0.06;
  const inBottomsHold =
    allBottomsOnJames && (bottomsHold > 0.06 || (act3 > 0.02 && transfer < 0.06)) && !transferActive;

  const jamesBottomsProgress = act3 > 0.02 && !transferActive ? 1 : bottomsDraw;

  const style = {
    "--fc-dock": dock,
    "--fc-desktop-form": desktopForm,
    "--fc-grid-reveal": gridReveal,
    "--fc-james-enter": jamesEnter,
    "--fc-devices-join": devicesJoin,
    "--fc-transfer": transfer,
    "--fc-merge-done": mergeDone,
    "--fc-bottoms-hold": bottomsHold,
    "--fc-bottoms-draw": bottomsDraw,
  } as CSSProperties;

  const captionTops = clamp01(1 - captionJames - captionMerge);

  const stageClass = [
    "esi-fc-stage",
    dock > 0.72 ? "is-docked" : "",
    jamesVisible ? "is-collab" : "",
    inBottomsHold ? "is-bottoms-hold" : "",
    transferActive ? "is-transfer" : "",
    mergeDone > 0.55 ? "is-merged" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={stageClass} style={style}>
      <p className="esi-fc-film-caption esi-fc-film-caption--tops" style={{ opacity: captionTops }}>
        <span className="esi-fc-film-caption__strong">You sketch the tops.</span>{" "}
        <span className="esi-fc-film-caption__soft">Louis Vuitton. Waist up.</span>
      </p>
      <p className="esi-fc-film-caption esi-fc-film-caption--james" style={{ opacity: captionJames }}>
        <span className="esi-fc-film-caption__strong">James sketches the bottoms.</span>{" "}
        <span className="esi-fc-film-caption__soft">Another screen. Another branch.</span>
      </p>
      <p className="esi-fc-film-caption esi-fc-film-caption--merge" style={{ opacity: captionMerge }}>
        <span className="esi-fc-film-caption__eyebrow">ESI</span>
        <span className="esi-fc-film-caption__head">
          <span className="esi-fc-film-caption__strong">
            Your <span className="esi-signature-text">time machine</span>.
          </span>{" "}
          <span className="esi-fc-film-caption__soft">Two timelines. One collection.</span>
        </span>
      </p>

      <FashionGridDesktop
        gridReveal={gridReveal}
        desktopForm={desktopForm}
        title={mergeDone > 0.5 ? "timeline.unified" : "collection.sketch"}
      >
        <div className="esi-fc-sketch-dock">
          {desktopFullLook ? (
            <FashionMergedSketchLight merge={transfer} fit />
          ) : (
            <FashionEditorialSketchLight />
          )}
        </div>
      </FashionGridDesktop>

      {jamesVisible ? (
        <FashionJamesDesktop
          enter={jamesEnter}
          join={devicesJoin}
          hold={bottomsHold}
          title={mergeDone > 0.4 ? "timeline.branch" : "james.sketch"}
        >
          <div className="esi-fc-james-sketch-stack">
            {jamesFullLook ? (
              <FashionMergedSketchLight merge={mergeDone} fit className="esi-fc-james-merged" />
            ) : (
              <>
                <FashionBottomsSketch
                  scrollProgress={jamesBottomsProgress}
                  fit
                  className="esi-fc-james-bottoms"
                  style={{ opacity: transferActive ? Math.max(0, 1 - transfer * 2.2) : 1 }}
                />
                {transferActive && transfer > 0.08 && transfer < 0.75 ? (
                  <FashionBottomsSketch
                    scrollProgress={1}
                    fit
                    className="esi-fc-bottoms-transfer"
                    style={{ opacity: Math.min(1, transfer) }}
                  />
                ) : null}
              </>
            )}
          </div>
        </FashionJamesDesktop>
      ) : null}
    </div>
  );
}
