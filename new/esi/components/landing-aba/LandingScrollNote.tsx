"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { ScrollNoteSheet } from "@/components/landing-aba/ScrollNoteSheet";

type Motion = "draw" | "join" | "branch" | "keep";

type Note = {
  prompt: string;
  title: string;
  support: string;
  kept: string;
  motion: Motion;
};

const NOTES: readonly Note[] = [
  {
    prompt: "Don't lose the afternoon",
    title: "Don't lose the afternoon.",
    support: "From an idea to a design. Make, modify, and explore possibilities.",
    kept: "Don't lose the afternoon. Every step is still there.",
    motion: "draw",
  },
  {
    prompt: "Doud everything connected",
    title: "Doud everything connected.",
    support:
      "Doud helps develop and refine physical designs across your creative tools, reducing repetitive work and keeping ideas moving.",
    kept: "More making. Less recovering.",
    motion: "join",
  },
  {
    prompt: "Fail without starting over",
    title: "Doud allows you to fail without starting over.",
    support: "Try another direction. Your earlier work stays.",
    kept: "Fail without starting over. Land the moment that worked.",
    motion: "branch",
  },
  {
    prompt: "Keep building",
    title: "Keep building.",
    support:
      "Doud keeps your work connected across tools, preserving the changes, decisions, and history behind what you make.",
    kept: "Keep building. From right where you are.",
    motion: "keep",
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
        <p>Make more. Manage less. Remember everything.</p>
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
            <p className="esi-note-sheet__statement-copy">{openNote.kept}</p>
            <NoteMotion kind={openNote.motion} />
          </div>
        </ScrollNoteSheet>
      ) : null}
    </section>
  );
}

function NoteMotion({ kind }: { kind: Motion }) {
  return (
    <svg className={`esi-note-play__art esi-note-play__art--${kind}`} viewBox="0 0 280 120" aria-hidden="true">
      <path className="esi-note-play__base" d="M24 78 H132" />
      <path className="esi-note-play__move" d={kind === "branch" ? "M132 78 C 168 78, 176 36, 220 36" : "M132 78 H248"} />
      {kind === "branch" ? <path className="esi-note-play__alt" d="M132 78 C 168 78, 176 108, 236 108" /> : null}
      {kind === "join" ? <path className="esi-note-play__alt" d="M24 42 H132" /> : null}
      <circle className="esi-note-play__node" cx="24" cy={kind === "join" ? 42 : 78} r="5" />
      <circle className="esi-note-play__node esi-note-play__node--b" cx="132" cy="78" r="5" />
      <circle className="esi-note-play__node esi-note-play__node--c" cx={kind === "branch" ? 220 : 248} cy={kind === "branch" ? 36 : 78} r="5" />
    </svg>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
