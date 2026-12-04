"use client";

import { useState } from "react";
import { DoudClip } from "@/components/landing-aba/DoudClip";
import { ScrollNoteSheet } from "@/components/landing-aba/ScrollNoteSheet";
import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";

type Clip = { src: string; poster: string };

type Card = {
  title: string;
  body: string;
  clip?: Clip;
};

const CARDS: readonly Card[] = [
  {
    title: "Inside your apps",
    body: "Sketch, talk, or just start. Doud sits on top of the tools you already use, in a browser or on your phone too.",
    clip: DOUD_CLIPS.heyBlender,
  },
  {
    title: "Every version, kept",
    body: "Go back to the moment it worked. Try a new direction without starting over.",
    clip: DOUD_CLIPS.versions,
  },
  {
    title: "One memory, every app",
    body: "Move from Rhino to Illustrator to Blender. Doud keeps the thread.",
    clip: DOUD_CLIPS.memory,
  },
  {
    title: "You decide",
    body: "Doud asks before it changes or shares anything.",
    clip: DOUD_CLIPS.decide,
  },
  {
    title: "The right people",
    body: "We're building toward a Doud that connects you with makers, mentors and collaborators who can help bring your work to life.",
  },
];

/** Five cards. A plus opens one recording. Cards without a recording stay closed. */
export function DoudPossible() {
  const [open, setOpen] = useState<Card | null>(null);

  return (
    <section className="doud-possible" id="doud-possible" aria-labelledby="doud-possible-title">
      <div className="doud-possible__inner">
        <h2 id="doud-possible-title">What Doud makes possible</h2>
        <div className="doud-possible__cards">
          {CARDS.map((card) => (
            <article
              key={card.title}
              className={`doud-possible__card${card.clip ? " doud-possible__card--play" : ""}`}
            >
              <h3>{card.title}</h3>
              <p>{card.body}</p>
              {card.clip ? (
                <button
                  type="button"
                  className="doud-possible__plus"
                  aria-label={`Open the recording for ${card.title}`}
                  onClick={() => setOpen(card)}
                >
                  <span className="doud-possible__plus-icon" aria-hidden="true" />
                </button>
              ) : null}
            </article>
          ))}
        </div>
      </div>
      {open?.clip ? (
        <ScrollNoteSheet onClose={() => setOpen(null)}>
          <div className="esi-note-sheet__statement">
            <h2 className="esi-note-sheet__headline" id="ooo-mode-title">
              {open.title}
            </h2>
            <figure className="esi-note-sheet__hero">
              <DoudClip
                src={open.clip.src}
                poster={open.clip.poster}
                label={open.title}
                play="open"
                className="doud-possible__film"
              />
            </figure>
            <p className="esi-note-sheet__support">{open.body}</p>
          </div>
        </ScrollNoteSheet>
      ) : null}
    </section>
  );
}
