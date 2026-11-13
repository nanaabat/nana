"use client";

import { FashionGridDesktop } from "@/components/landing-aba/fashion-collab/FashionGridDesktop";
import { FashionHfStill } from "@/components/landing-aba/fashion-collab/FashionHfStill";
import { FashionJamesDesktop } from "@/components/landing-aba/fashion-collab/FashionJamesDesktop";
import type { CSSProperties } from "react";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function seg(progress: number, a: number, b: number) {
  return clamp01((progress - a) / (b - a));
}

function hold(progress: number, inn: number, peak: number, out: number) {
  if (progress <= inn) return 0;
  if (progress < peak) return seg(progress, inn, peak);
  if (progress < out) return 1;
  return 1 - seg(progress, out, Math.min(1, out + 0.1));
}

type Props = {
  progress: number;
};

/**
 * Ksenia's tools, on the same computers as the dresses film.
 * Rhino, then Illustrator, then the drawings back on the Rhino screen.
 */
export function VerseFilmStage({ progress }: Props) {
  const p = progress;
  const illo = seg(p, 0.3, 0.5);
  const back = seg(p, 0.64, 0.84);
  const style = {
    "--vf-illo": illo,
    "--vf-back": back,
    "--fc-dock": 1,
    "--fc-grid-reveal": 1,
    "--fc-desktop-form": 1,
  } as CSSProperties;

  return (
    <div className="esi-fc-stage esi-vf-stage is-docked" style={style}>
      <FashionJamesDesktop enter={illo} join={0} hold={1} title="ksenia.illustrator">
        <FashionHfStill variant="dresses" progress={1} fit />
      </FashionJamesDesktop>
      <FashionGridDesktop gridReveal={1} desktopForm={1} title="ksenia.rhino">
        <div className={`esi-vf-screen${back > 0.35 ? " is-linked" : ""}`}>
          <div className="esi-vf-screen__form">
            <FashionHfStill variant="complete" progress={1} fit />
          </div>
          <div className="esi-vf-screen__looks">
            <FashionHfStill variant="dresses" progress={1} fit />
          </div>
        </div>
      </FashionGridDesktop>
      <p className="esi-vf-caption" style={{ opacity: hold(p, 0.02, 0.12, 0.3) }}>
        Ksenia builds the form in Rhino.
      </p>
      <p className="esi-vf-caption" style={{ opacity: hold(p, 0.34, 0.48, 0.62) }}>
        Ksenia draws the looks in Illustrator.
      </p>
      <p className="esi-vf-caption" style={{ opacity: hold(p, 0.66, 0.8, 1.2) }}>
        Doud carries the drawings back to Rhino.
      </p>
    </div>
  );
}
