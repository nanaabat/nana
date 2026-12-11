"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { DoudClip } from "@/components/landing-aba/DoudClip";
import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";
import { ScrollNoteSheet } from "@/components/landing-aba/ScrollNoteSheet";
import type { LandingVoice } from "@/lib/copy/physical-os";

type Note = {
  prompt: string;
  title: string;
  support: string;
  clip?: { src: string; poster: string; label: string };
};

const ESI_NOTES: readonly Note[] = [
  {
    prompt: "Inside your tools",
    title: "Inside your tools",
    support: "Sketch, talk, or just start. Esi sits with the tools you already use, in a browser or on your phone too.",
    clip: DOUD_CLIPS.inside,
  },
  {
    prompt: "Every version, kept",
    title: "Every version, kept",
    support: "Go back to the moment it worked. Try a new direction without starting over.",
    clip: DOUD_CLIPS.versions,
  },
  {
    prompt: "One memory, every tool",
    title: "One memory, every tool",
    support: "Move from Rhino to Illustrator to Blender. Esi keeps the thread.",
    clip: DOUD_CLIPS.memory,
  },
  {
    prompt: "You decide",
    title: "You decide",
    support: "Esi asks before it changes or shares anything.",
    clip: DOUD_CLIPS.decide,
  },
  {
    prompt: "The right people",
    title: "The right people",
    support:
      "We're building toward an Esi that connects you with makers, mentors and collaborators who can help bring your work to life.",
    clip: DOUD_CLIPS.rightPeople,
  },
];

const NOTES: readonly Note[] = [
  {
    prompt: "Inside your apps",
    title: "Inside your apps",
    support: "Sketch, talk, or just start. Doud sits on top of the tools you already use, in a browser or on your phone too.",
    clip: DOUD_CLIPS.inside,
  },
  {
    prompt: "Every version, kept",
    title: "Every version, kept",
    support: "Go back to the moment it worked. Try a new direction without starting over.",
    clip: DOUD_CLIPS.versions,
  },
  {
    prompt: "One memory, every app",
    title: "One memory, every app",
    support: "Move from Rhino to Illustrator to Blender. Doud keeps the thread.",
    clip: DOUD_CLIPS.memory,
  },
  {
    prompt: "You decide",
    title: "You decide",
    support: "Doud asks before it changes or shares anything.",
    clip: DOUD_CLIPS.decide,
  },
  {
    prompt: "The right people",
    title: "The right people",
    support: "We're building toward a Doud that connects you with makers, mentors and collaborators who can help bring your work to life.",
    clip: DOUD_CLIPS.rightPeople,
  },
];

/**
 * One full screen per point. The headline sits left, the note sits beside it,
 * and the bottom pill opens that point's recording.
 */
export function LandingScrollNote({ voice = "doud" }: { voice?: LandingVoice }) {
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

  const notes = voice === "esi-os" ? ESI_NOTES : NOTES;
  const note = notes[step] ?? notes[0];
  const openNote = openSheet === null ? null : notes[openSheet];

  return (
    <section className="esi-landing-scroll-note" aria-labelledby="esi-possible-title">
      <header className="esi-landing-scroll-note__intro">
        <h2 id="esi-possible-title">{voice === "esi-os" ? "What Esi makes possible." : "What Doud makes possible."}</h2>
      </header>
      <div className="esi-landing-scroll-note__runway" ref={runwayRef}>
        {notes.map((item) => (
          <article key={item.title} className="esi-landing-scroll-note__chapter" data-chapter="">
            <h2>{item.title}</h2>
            <p>{item.support}</p>
          </article>
        ))}
      </div>

      {note.clip ? (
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
      ) : null}

      {openNote?.clip ? (
        <ScrollNoteSheet
          onClose={() => {
            setOpenSheet(null);
            pillRef.current?.focus();
          }}
        >
          <div className="esi-note-sheet__statement" id="esi-note-play">
            <h2 className="esi-note-sheet__headline" id="ooo-mode-title">
              {openNote.title}
            </h2>
            <figure className="esi-note-sheet__hero">
              <DoudClip
                src={openNote.clip.src}
                poster={openNote.clip.poster}
                label={openNote.title}
                play="open"
                className="doud-possible__film"
              />
            </figure>
            <p className="esi-note-sheet__support">{openNote.support}</p>
          </div>
        </ScrollNoteSheet>
      ) : null}
    </section>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
