"use client";

import { FashionGridDesktop } from "@/components/landing-aba/fashion-collab/FashionGridDesktop";
import { VerseSheetArt, VerseVaultArt } from "@/components/landing-aba/verse-film/VerseSheetArt";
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

  const rhinoPop = seg(p, 0.34, 0.48);
  const rhinoDraw = seg(p, 0.4, 0.56);
  const illoPop = seg(p, 0.52, 0.66);
  const illoDraw = seg(p, 0.58, 0.74);
  const fit = seg(p, 0.68, 0.82);
  const linked = seg(p, 0.76, 0.9);
  const preview = seg(p, 0.9, 1);

  const style = {
    "--fc-dock": dock,
    "--fc-desktop-form": desktopForm,
    "--fc-grid-reveal": gridReveal,
    "--fc-james-enter": rhinoPop,
    "--vf-fit": fit,
    "--vf-link": linked,
  } as CSSProperties;

  const stageClass = [
    "esi-fc-stage",
    "esi-vf-stage",
    dock > 0.72 ? "is-docked" : "",
    fit > 0.45 ? "is-linked" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={stageClass} style={style}>
      <svg className="esi-vf-bridge" style={{ opacity: linked }} viewBox="0 0 640 360" aria-hidden="true">
        <path d="M70 250 C 180 190, 250 210, 320 200" />
        <path d="M570 250 C 460 190, 390 210, 320 200" />
        <circle cx="320" cy="200" r="4" />
      </svg>
      <p className="esi-fc-film-caption esi-fc-film-caption--merge esi-vf-preview" style={{ opacity: preview }}>
        <span className="esi-fc-film-caption__eyebrow">Preview of what is coming</span>
        <span className="esi-fc-film-caption__head">
          <span className="esi-fc-film-caption__soft">
            Doud helps change a design, then keeps that change. Not a feature available today.
          </span>
        </span>
      </p>

      <FashionGridDesktop
        gridReveal={gridReveal}
        desktopForm={desktopForm}
        title={linked > 0.35 ? "doud.verse" : "vault"}
      >
        <div className="esi-fc-sketch-dock">
          <VerseVaultArt
          rhino={Math.max(seg(act1, 0.55, 1), rhinoDraw, linked)}
          illo={Math.max(seg(act1, 0.7, 1), illoDraw, linked)}
          linked={linked}
          preview={preview}
        />
        </div>
      </FashionGridDesktop>

      {rhinoPop > 0.04 ? (
        <Satellite side="left" pop={rhinoPop} join={0} title="doud.rhino">
          <VerseSheetArt kind="rhino" draw={rhinoDraw} />
        </Satellite>
      ) : null}
      {illoPop > 0.04 ? (
        <Satellite side="right" pop={illoPop} join={0} title="doud.illustrator">
          <VerseSheetArt kind="illustrator" draw={illoDraw} />
        </Satellite>
      ) : null}
    </div>
  );
}
