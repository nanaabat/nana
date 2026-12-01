"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { DoudClip } from "@/components/landing-aba/DoudClip";
import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";
import { ScrollNoteSheet } from "@/components/landing-aba/ScrollNoteSheet";

type Note = {
  prompt: string;
  title: string;
  support: string;
  kept: string;
  clip: (typeof DOUD_CLIPS)[keyof typeof DOUD_CLIPS];
};

const NOTES: readonly Note[] = [
  {
    prompt: "Suggest a change",
    title: "Doud looks at the model and suggests a change.",
    support: "Ink on the Suzanne model already open in Blender.",
    kept: "Ink on the Suzanne model already open in Blender.",
    clip: DOUD_CLIPS.blender,
  },
  {
    prompt: "A line on the chair",
    title: "A suggestion, drawn on the chair.",
    support: "A line around the seat in FreeCAD.",
    kept: "A line around the seat in FreeCAD.",
    clip: DOUD_CLIPS.freecad,
  },
  {
    prompt: "Options on the drawing",
    title: "Talk through an idea. Options on the drawing.",
    support: "Lines on the chair already open in Inkscape.",
    kept: "Lines on the chair already open in Inkscape.",
    clip: DOUD_CLIPS.inkscape,
  },
  {
    prompt: "Review it, then build it",
    title: "Hey Doud: from a rough idea to a reviewed, sized model.",
    support: "Idea, Sketch, Review, Make. A 120 by 80 by 40 mm box, then the size check in Blender.",
    kept: "Idea, Sketch, Review, Make. A 120 by 80 by 40 mm box, then the size check in Blender.",
    clip: DOUD_CLIPS.hey,
  },
];

/**
 * Homepage note on light and dark. Sits where the chapter laptop used to.
 * The plus opens a full sheet for the line on screen.
 */
export function LandingScrollNote() {
  const runwayRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLButtonElement>(null);
  const [step, setStep] = useState(0);
  const [openSheet, setOpenSheet] = useState<number | null>(null);

  useLayoutEffect(() => {
    const runway = runwayRef.current;
    const root = runway?.parentElement;
    if (!runway || !root) return;

    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    const measure = () => {
      const viewH = window.innerHeight;
      const rect = runway.getBoundingClientRect();
      const enter = 1 - clamp((rect.top - viewH * 0.55) / (viewH * 0.35), 0, 1);
      const leave = clamp(rect.bottom / (viewH * 0.55), 0, 1);
      const open = media.matches ? (enter > 0 && leave > 0 ? 1 : 0) : Math.min(enter, leave);
      const eased = media.matches ? open : 1 - Math.pow(1 - open, 3);
      root.style.setProperty("--note-open", eased.toFixed(4));

      const chapters = runway.querySelectorAll<HTMLElement>("[data-chapter]");
      let best = 0;
      let bestDist = Number.POSITIVE_INFINITY;
      chapters.forEach((chapter, index) => {
        const box = chapter.getBoundingClientRect();
        const dist = Math.abs(box.top + box.height / 2 - viewH * 0.42);
        if (dist < bestDist) {
          bestDist = dist;
          best = index;
        }
      });
      setStep((current) => (current === best ? current : best));
    };

    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    media.addEventListener("change", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      media.removeEventListener("change", onScroll);
    };
  }, []);

  const note = NOTES[step];
  const openNote = openSheet === null ? null : NOTES[openSheet];

  return (
    <section className="esi-landing-scroll-note" aria-labelledby="esi-possible-title">
      <header className="esi-landing-scroll-note__intro">
        <h2 id="esi-possible-title">What Doud makes possible.</h2>
        <p>Look at the model. Talk it through. Review it.</p>
      </header>
      <div className="esi-landing-scroll-note__runway" ref={runwayRef}>
        {NOTES.map((item) => (
          <article key={item.prompt} className="esi-landing-scroll-note__chapter" data-chapter="">
            <h2>{item.title}</h2>
            <p>{item.support}</p>
          </article>
        ))}
      </div>

      <div className="esi-landing-scroll-note__dock" data-more={openNote ? "open" : "closed"}>
        <button
          ref={pillRef}
          type="button"
          className="esi-landing-scroll-note__pill"
          aria-expanded={openNote !== null}
          aria-controls="esi-note-play"
          onClick={() => setOpenSheet(openSheet === step ? null : step)}
        >
          <span className="esi-landing-scroll-note__pill-copy" key={note.prompt}>
            {note.prompt}
          </span>
          <span className="esi-landing-scroll-note__plus" aria-hidden="true">
            <span className="esi-landing-scroll-note__plus-icon" />
          </span>
        </button>
      </div>

      {openNote ? (
        <ScrollNoteSheet
          onClose={() => {
            setOpenSheet(null);
            pillRef.current?.focus();
          }}
        >
          <div className="esi-note-sheet__statement" id="esi-note-play">
            <h2 className="esi-note-sheet__headline" id="ooo-mode-title">
              <span>{openNote.title}</span>
            </h2>
            <p className="esi-note-sheet__statement-copy">{openNote.support}</p>
            <DoudClip {...openNote.clip} />
          </div>
        </ScrollNoteSheet>
      ) : null}
    </section>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
