"use client";

import type { CSSProperties, ReactNode } from "react";
import { DoudClip } from "@/components/landing-aba/DoudClip";
import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";
import { FashionGridDesktop } from "@/components/landing-aba/fashion-collab/FashionGridDesktop";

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

type Beat = {
  id: string;
  title: string;
  tool: string;
  file: string;
  note: string;
  art: ReactNode;
};

const BEATS: readonly Beat[] = [
  {
    id: "blender",
    title: "Blender",
    tool: "Blender",
    file: "Suzanne",
    note: "Doud looks at the model and suggests a change.",
    art: <DoudClip {...DOUD_CLIPS.blender} />,
  },
  {
    id: "inkscape",
    title: "Inkscape",
    tool: "Inkscape",
    file: "chair",
    note: "Talk through the chair, and Doud draws options on it.",
    art: <DoudClip {...DOUD_CLIPS.inkscape} />,
  },
];

function Computer({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="esi-fc-stage is-docked esi-vf-machine">
      <FashionGridDesktop gridReveal={1} desktopForm={1} title={title}>
        <div className="esi-vf-screen">{children}</div>
      </FashionGridDesktop>
    </div>
  );
}

function DoudBetween() {
  return (
    <div className="esi-vf-mascot" aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- theme still, same asset as the mark */}
      <img className="esi-vf-mascot__img esi-vf-mascot__img--dark" src="/doud-film/poster.png" alt="" draggable={false} />
      {/* eslint-disable-next-line @next/next/no-img-element -- theme still, same asset as the mark */}
      <img className="esi-vf-mascot__img esi-vf-mascot__img--light" src="/doud-film/poster-light.png?v=2" alt="" draggable={false} />
    </div>
  );
}

function Finale({ shrink }: { shrink: number }) {
  const style = { "--vf-shrink": shrink } as CSSProperties;
  return (
    <div className="esi-vf-finale" style={style}>
      <div className="esi-vf-finale__slot">
        <Computer title="Blender">
          <DoudClip {...DOUD_CLIPS.blender} />
        </Computer>
      </div>
      <DoudBetween />
      <div className="esi-vf-finale__slot">
        <Computer title="Inkscape">
          <DoudClip {...DOUD_CLIPS.inkscape} />
        </Computer>
      </div>
    </div>
  );
}

type Props = {
  progress: number;
  reduce?: boolean;
};

/**
 * One computer switches tools, then two versions sit left and right of Doud
 * and shrink to the small desktop above this film (about 280px).
 */
export function VerseFilmStage({ progress, reduce = false }: Props) {
  if (reduce) {
    return (
      <div className="esi-vf-still">
        {BEATS.map((beat) => (
          <article key={beat.id} className="esi-vf-still__beat">
            <Computer title={beat.title}>{beat.art}</Computer>
            <p className="esi-vf-caption is-shown">
              {beat.tool}. {beat.file}. {beat.note}
            </p>
          </article>
        ))}
        <Finale shrink={1} />
        <p className="esi-vf-caption is-shown">Doud looks at the model and suggests a change.</p>
      </div>
    );
  }

  const toolT = clamp01(progress / 0.62);
  const slide = smooth(seg(toolT, 0.3, 0.46)) + smooth(seg(toolT, 0.64, 0.8));
  const finale = smooth(seg(progress, 0.58, 0.7));
  const shrink = smooth(seg(progress, 0.74, 1));
  const beat = BEATS[Math.min(BEATS.length - 1, Math.round(slide))];
  const style = { "--vf-slide": slide, "--vf-finale": finale } as CSSProperties;

  return (
    <div className="esi-vf-stage" style={style}>
      <div className="esi-vf-switch">
        <Computer title={beat.title}>{beat.art}</Computer>
      </div>
      <Finale shrink={shrink} />
      <div className="esi-vf-captions">
        <p className="esi-vf-caption" style={{ opacity: finale > 0.45 ? 0 : 1 }}>
          {beat.tool}. {beat.file}. {beat.note}
        </p>
        <p className="esi-vf-caption" style={{ opacity: finale }}>
          Doud looks at the model and suggests a change.
        </p>
      </div>
    </div>
  );
}
