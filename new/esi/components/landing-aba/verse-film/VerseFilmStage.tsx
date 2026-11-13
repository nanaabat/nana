"use client";

import { FashionGridDesktop } from "@/components/landing-aba/fashion-collab/FashionGridDesktop";
import { VerseToolArt, VerseVaultArt } from "@/components/landing-aba/verse-film/VerseSheetArt";
import type { CSSProperties, ReactNode } from "react";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function seg(progress: number, a: number, b: number) {
  return clamp01((progress - a) / (b - a));
}

type Props = {
  progress: number;
};

function Satellite({
  side,
  pop,
  join,
  title,
  children,
}: {
  side: "left" | "right";
  pop: number;
  join: number;
  title: string;
  children: ReactNode;
}) {
  const style = {
    "--fc-james-enter": pop,
    "--fc-devices-join": join,
    "--fc-bottoms-hold": 0,
  } as CSSProperties;

  return (
    <div className={`esi-fc-james-desktop esi-vf-sat esi-vf-sat--${side}`} style={style} aria-hidden>
      <div className="esi-fc-james-desktop__monitor">
        <div className="esi-fc-james-desktop__bezel">
          <div className="esi-fc-james-desktop__toolbar">
            <span className="esi-fc-traffic esi-fc-traffic--close" />
            <span className="esi-fc-traffic esi-fc-traffic--min" />
            <span className="esi-fc-traffic esi-fc-traffic--max" />
            <span className="esi-fc-james-desktop__title">{title}</span>
          </div>
          <div className="esi-fc-james-desktop__screen">
            <div className="esi-fc-james-desktop__sketch">{children}</div>
          </div>
        </div>
        <div className="esi-fc-james-desktop__stand" />
        <div className="esi-fc-james-desktop__base" />
      </div>
    </div>
  );
}

const ACT1_END = 0.34;

/**
 * Opens on one large desktop, the same size as the timeline film.
 * The left screen enters at that same size and holds, then the right
 * screen does the same. Both side screens then scale down so the three
 * fit on screen. The center desktop stays at the opening size.
 */
export function VerseFilmStage({ progress }: Props) {
  const p = progress;
  const act1 = clamp01(p / ACT1_END);

  const gridReveal = seg(act1, 0.18, 0.38);
  const desktopForm = seg(act1, 0.32, 0.68);
  const dock = seg(act1, 0.42, 0.86);

  const rhinoPop = seg(p, 0.28, 0.42);
  const rhinoDraw = seg(p, 0.34, 0.52);
  const illoPop = seg(p, 0.46, 0.6);
  const illoDraw = seg(p, 0.52, 0.68);
  const fit = seg(p, 0.64, 0.78);
  const meet = seg(p, 0.74, 0.86);
  const passDraw = seg(p, 0.82, 0.91);
  const passModel = seg(p, 0.9, 0.98);
  const hemOnForm = seg(passDraw, 0.42, 0.82);
  const sleeveOnFlats = seg(passModel, 0.42, 0.82);

  const style = {
    "--fc-dock": dock,
    "--fc-desktop-form": desktopForm,
    "--fc-grid-reveal": gridReveal,
    "--fc-james-enter": rhinoPop,
    "--vf-fit": fit,
    "--vf-meet": meet,
    "--vf-pass-draw": passDraw,
    "--vf-pass-model": passModel,
  } as CSSProperties;

  const stageClass = [
    "esi-fc-stage",
    "esi-vf-stage",
    dock > 0.72 ? "is-docked" : "",
    fit > 0.45 ? "is-linked" : "",
    meet > 0.2 ? "is-meeting" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const bead = (pass: number) => (pass > 0.06 && pass < 0.94 ? 1 : 0);

  return (
    <div className={stageClass} style={style}>
      <span
        className="esi-vf-exchange esi-vf-exchange--to-model"
        style={{ opacity: bead(passDraw) }}
        aria-hidden="true"
      />
      <span
        className="esi-vf-exchange esi-vf-exchange--to-draw"
        style={{ opacity: bead(passModel) }}
        aria-hidden="true"
      />

      <FashionGridDesktop gridReveal={gridReveal} desktopForm={desktopForm} title="vault">
        <div className="esi-fc-sketch-dock">
          <VerseVaultArt form={Math.max(rhinoDraw, hemOnForm)} flats={Math.max(illoDraw, sleeveOnFlats)} />
        </div>
      </FashionGridDesktop>

      {rhinoPop > 0.04 ? (
        <Satellite side="left" pop={rhinoPop} join={0} title="doud.rhino">
          <VerseToolArt role="rhino" draw={rhinoDraw} landed={hemOnForm} />
        </Satellite>
      ) : null}
      {illoPop > 0.04 ? (
        <Satellite side="right" pop={illoPop} join={0} title="doud.illustrator">
          <VerseToolArt role="illustrator" draw={illoDraw} landed={sleeveOnFlats} />
        </Satellite>
      ) : null}
    </div>
  );
}
