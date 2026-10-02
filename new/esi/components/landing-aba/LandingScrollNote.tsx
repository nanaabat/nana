"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { ScrollNoteSheet, type NoteSheet } from "@/components/landing-aba/ScrollNoteSheet";

type Note = {
  prompt: string;
  title: string;
  sheet: NoteSheet;
};

const NOTES: readonly Note[] = [
  {
    prompt: "Make the risky change",
    title: "Make the risky change.",
    sheet: {
      headline: ["Make the risky change.", "The moment before it stays."],
      hero: { kind: "video", caption: "Push the model somewhere new. The last good moment waits." },
      tiles: [
        { caption: "Before the change" },
        { caption: "The risky move" },
        { caption: "Peek back" },
        { caption: "Compare the two" },
        { caption: "Land the earlier moment" },
        { caption: "Try it again" },
        { caption: "Keep both" },
        { caption: "Seal what worked" },
      ],
      pair: [{ caption: "Where you were" }, { caption: "Where you went" }],
    },
  },
  {
    prompt: "Don’t lose the afternoon",
    title: "Don’t lose the afternoon.",
    sheet: {
      headline: ["Don’t lose the afternoon.", "Every step is still there."],
      hero: { kind: "video", caption: "Hours of work, kept moment by moment." },
      tiles: [
        { caption: "1:00 pm" },
        { caption: "2:15 pm" },
        { caption: "3:40 pm" },
        { caption: "4:20 pm" },
        { caption: "A crash" },
        { caption: "Reopen" },
        { caption: "Right where you were" },
        { caption: "Keep going" },
      ],
      pair: [{ caption: "The afternoon" }, { caption: "The Seal at the end" }],
    },
  },
  {
    prompt: "More making. Less recovering",
    title: "More making. Less recovering.",
    sheet: {
      headline: ["More making.", "Less recovering."],
      hero: {
        kind: "video",
        src: "/video-of-doud.mp4",
        caption: "No saving copies. No digging through files.",
      },
      tiles: [
        { caption: "No Save As" },
        { caption: "No final_v7" },
        { caption: "No redraw" },
        { caption: "No lost hour" },
        { caption: "One History" },
        { caption: "One click back" },
        { caption: "One Seal" },
        { caption: "Back to making" },
      ],
      pair: [{ caption: "Recovering" }, { caption: "Making" }],
    },
  },
  {
    prompt: "Fail without starting over",
    title: "Fail without starting over.",
    sheet: {
      headline: ["Fail without starting over.", "Land the moment that worked."],
      hero: { kind: "video", caption: "A dead end is just another moment." },
      tiles: [
        { caption: "The idea" },
        { caption: "The dead end" },
        { caption: "Another dead end" },
        { caption: "Scrub back" },
        { caption: "Find the good one" },
        { caption: "Land it" },
        { caption: "Branch from there" },
        { caption: "Try again" },
      ],
      pair: [{ caption: "The version that failed" }, { caption: "The one you kept" }],
    },
  },
  {
    prompt: "Keep building",
    title: "Keep building.",
    sheet: {
      headline: ["Keep building.", "From right where you are."],
      hero: { kind: "video", caption: "Doud keeps up so you never stop." },
      tiles: [
        { caption: "Rhino" },
        { caption: "Revit" },
        { caption: "Illustrator" },
        { caption: "Desk" },
        { caption: "Moments" },
        { caption: "Seals" },
        { caption: "Chronicle" },
        { caption: "Tomorrow" },
      ],
      pair: [{ caption: "Today" }, { caption: "Every day after" }],
    },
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
  const sheetNote = openSheet === null ? null : NOTES[openSheet];

  return (
    <section className="esi-landing-scroll-note" aria-label="Doud notes">
      <div className="esi-landing-scroll-note__runway" ref={runwayRef}>
        {NOTES.map((item) => (
          <article key={item.prompt} className="esi-landing-scroll-note__chapter" data-chapter="">
            <h2>{item.title}</h2>
          </article>
        ))}
      </div>

      <div className="esi-landing-scroll-note__dock" data-more={sheetNote ? "open" : "closed"}>
        <button
          ref={pillRef}
          type="button"
          className="esi-landing-scroll-note__pill"
          aria-haspopup="dialog"
          aria-expanded={sheetNote !== null}
          onClick={() => setOpenSheet(step)}
        >
          <span className="esi-landing-scroll-note__pill-copy" key={note.prompt}>
            {note.prompt}
          </span>
          <span className="esi-landing-scroll-note__plus" aria-hidden="true">
            <span className="esi-landing-scroll-note__plus-icon" />
          </span>
        </button>
      </div>

      {sheetNote ? (
        <ScrollNoteSheet
          key={sheetNote.prompt}
          sheet={sheetNote.sheet}
          onClose={() => {
            setOpenSheet(null);
            pillRef.current?.focus();
          }}
        />
      ) : null}
    </section>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
