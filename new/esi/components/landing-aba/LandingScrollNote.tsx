"use client";

import { useLayoutEffect, useRef, useState } from "react";

const NOTES = [
  {
    prompt: "Doud keeps what came before",
    title: "Doud keeps what came before.",
    body: "The path stays with the work, so a later moment still knows how it got there.",
    soon: false,
  },
  {
    prompt: "See one moment become the next",
    title: "See one moment become the next.",
    body: "Hold two states together and read the change instead of guessing at it.",
    soon: false,
  },
  {
    prompt: "Try another direction",
    title: "Try another direction.",
    body: "Leave this path intact and explore a second one from the same moment.",
    soon: false,
  },
  {
    prompt: "Talk, sketch, or point",
    title: "Talk, sketch, or point.",
    body: "",
    soon: true,
  },
] as const;

/**
 * Homepage note on light and dark. Sits where the chapter laptop used to.
 * The plus opens the longer line. Coming soon stays on the last note.
 */
export function LandingScrollNote() {
  const runwayRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [more, setMore] = useState(false);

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

  return (
    <section className="esi-landing-scroll-note" aria-label="Doud notes">
      <div className="esi-landing-scroll-note__runway" ref={runwayRef}>
        {NOTES.map((item) => (
          <article key={item.prompt} className="esi-landing-scroll-note__chapter" data-chapter="">
            <h2>
              {item.title}
              {item.soon ? <span className="esi-landing-scroll-note__soon">Coming soon</span> : null}
            </h2>
          </article>
        ))}
      </div>

      <div className="esi-landing-scroll-note__dock" data-more={more ? "open" : "closed"}>
        <div className="esi-landing-scroll-note__more" hidden={!more}>
          <p className="esi-landing-scroll-note__more-title">{note.title}</p>
          {note.soon ? (
            <p className="esi-landing-scroll-note__more-body">Coming soon.</p>
          ) : (
            <p className="esi-landing-scroll-note__more-body">{note.body}</p>
          )}
        </div>
        <button
          type="button"
          className="esi-landing-scroll-note__pill"
          aria-expanded={more}
          onClick={() => setMore((open) => !open)}
        >
          <span className="esi-landing-scroll-note__pill-copy" key={note.prompt}>
            {note.prompt}
          </span>
          {note.soon ? <span className="esi-landing-scroll-note__soon">Coming soon</span> : null}
          <span className="esi-landing-scroll-note__plus" aria-hidden="true">
            <span className="esi-landing-scroll-note__plus-icon" />
          </span>
        </button>
      </div>
    </section>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
