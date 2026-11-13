"use client";

import type { CSSProperties } from "react";
import { FashionGridDesktop } from "@/components/landing-aba/fashion-collab/FashionGridDesktop";
import { IllustratorDrawing, RhinoHistory, RhinoModel } from "@/components/landing-aba/verse-film/KseniaSketch";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function seg(progress: number, a: number, b: number) {
  return clamp01((progress - a) / (b - a));
}

function smooth(t: number) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function band(progress: number, a: number, b: number) {
  const fade = 0.06;
  if (progress < a || progress > b) return 0;
  const inn = a <= 0 ? 1 : clamp01((progress - a) / fade);
  const out = b >= 1 ? 1 : clamp01((b - progress) / fade);
  return Math.min(inn, out);
}

type Props = {
  progress: number;
};

const FRAMES = [
  { id: "rhino", art: <RhinoModel /> },
  { id: "illustrator", art: <IllustratorDrawing /> },
  { id: "history", art: <RhinoHistory /> },
] as const;

function windowTitle(slide: number) {
  if (slide < 0.55) return "ksenia.rhino";
  if (slide < 1.55) return "ksenia.illustrator";
  return "ksenia.rhino";
}

/**
 * The dresses-film computer, centered. The swipe stays inside the screen:
 * Rhino, Illustrator, then the drawing carried back to Rhino.
 */
export function VerseFilmStage({ progress }: Props) {
  const slide = smooth(seg(progress, 0.24, 0.4)) + smooth(seg(progress, 0.58, 0.74));
  const style = { "--vf-slide": slide } as CSSProperties;

  return (
    <div className="esi-vf-stage">
      <div className="esi-fc-stage is-docked esi-vf-machine">
        <FashionGridDesktop gridReveal={1} desktopForm={1} title={windowTitle(slide)}>
          <div className="esi-vf-screen" style={style}>
            <div className="esi-vf-reel">
              {FRAMES.map((frame) => (
                <div className="esi-vf-reel__frame" key={frame.id}>
                  {frame.art}
                </div>
              ))}
            </div>
          </div>
        </FashionGridDesktop>
      </div>
      <div className="esi-vf-captions">
        <p className="esi-vf-caption" style={{ opacity: band(progress, 0, 0.26) }}>
          Ksenia builds the form in Rhino.
        </p>
        <p className="esi-vf-caption" style={{ opacity: band(progress, 0.38, 0.6) }}>
          Ksenia draws the looks in Illustrator.
        </p>
        <p className="esi-vf-caption" style={{ opacity: band(progress, 0.72, 1) }}>
          Doud carries the drawings back to Rhino.
        </p>
      </div>
    </div>
  );
}
