"use client";

import { useRef, useState, type CSSProperties } from "react";
import { DoudClip } from "@/components/landing-aba/DoudClip";
import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";
import { ScrollNoteSheet } from "@/components/landing-aba/ScrollNoteSheet";

type Point = {
  title: string;
  body: string;
  clip?: { src: string; poster: string; label: string };
  ratio?: string;
};

const POINTS: readonly Point[] = [
  {
    title: "Inside your apps",
    body: "Sketch, talk, or just start. Doud sits on top of the tools you already use, in a browser or on your phone too.",
    clip: DOUD_CLIPS.heyBlender,
    ratio: "1360 / 850",
  },
  {
    title: "Every version, kept",
    body: "Go back to the moment it worked. Try a new direction without starting over.",
    clip: DOUD_CLIPS.versions,
    ratio: "1280 / 766",
  },
  {
    title: "One memory, every app",
    body: "Move from Rhino to Illustrator to Blender. Doud keeps the thread.",
    clip: DOUD_CLIPS.memory,
    ratio: "1280 / 702",
  },
  {
    title: "You decide",
    body: "Doud asks before it changes or shares anything.",
    clip: DOUD_CLIPS.decide,
    ratio: "1280 / 702",
  },
  {
    title: "The right people",
    body: "We're building toward a Doud that connects you with makers, mentors and collaborators who can help bring your work to life.",
  },
];

/** Dark editorial list. A plus opens one recording. */
export function LandingScrollNote() {
  const plusRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState<Point | null>(null);

  return (
    <section className="esi-landing-scroll-note" aria-labelledby="esi-possible-title">
      <header className="esi-landing-scroll-note__intro">
        <h2 id="esi-possible-title">What Doud makes possible.</h2>
      </header>
      <ol className="esi-possible-rows">
        {POINTS.map((point) => (
          <li key={point.title} className="esi-possible-rows__row">
            <div>
              <h3>{point.title}</h3>
              <p>{point.body}</p>
            </div>
            {point.clip ? (
              <button
                ref={open?.title === point.title ? plusRef : undefined}
                type="button"
                className="esi-landing-scroll-note__pill esi-possible-rows__plus"
                aria-label={`Open the recording for ${point.title}`}
                onClick={() => setOpen(point)}
              >
                <span className="esi-landing-scroll-note__plus" aria-hidden="true">
                  <span className="esi-landing-scroll-note__plus-icon" />
                </span>
              </button>
            ) : null}
          </li>
        ))}
      </ol>
      {open?.clip ? (
        <ScrollNoteSheet
          onClose={() => {
            setOpen(null);
            plusRef.current?.focus();
          }}
        >
          <div className="esi-note-sheet__statement" id="esi-note-play" style={{ "--film-ratio": open.ratio } as CSSProperties}>
            <h2 className="doud-possible__sheet-title" id="ooo-mode-title">
              {open.title}
            </h2>
            <DoudClip
              src={open.clip.src}
              poster={open.clip.poster}
              label={open.title}
              play="tap"
              className="doud-possible__film"
            />
          </div>
        </ScrollNoteSheet>
      ) : null}
    </section>
  );
}
