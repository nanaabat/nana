"use client";

import { useState } from "react";
import { DoudClip } from "@/components/landing-aba/DoudClip";
import { ScrollNoteSheet } from "@/components/landing-aba/ScrollNoteSheet";
import { DOUD_CLIPS } from "@/components/landing-aba/doud-clips";

type Clip = { src: string; poster: string };

type Card = {
  title: string;
  body: string;
  note?: string;
  quiet?: boolean;
  clip?: Clip;
  /** Native frame for a recording that is not 16:9. */
  native?: boolean;
};

const CARDS: readonly Card[] = [
  {
    title: "Inside your apps",
    body: "Sketch, talk, or just start. Doud sits on top of the tools you already use, in a browser or on your phone too.",
    clip: DOUD_CLIPS.inkscape,
  },
  {
    title: "Every version, kept",
    body: "Go back to the moment it worked. Try a new direction without starting over.",
    clip: DOUD_CLIPS.versions,
    native: true,
  },
  {
    title: "One memory, every app",
    body: "Move from Rhino to Illustrator to Blender. Doud keeps the thread.",
    clip: DOUD_CLIPS.build,
  },
  {
    title: "You decide",
    body: "Doud asks before it changes or shares anything. It refuses weapons and violence, stops when unsure, and logs every refusal.",
    clip: DOUD_CLIPS.blender,
  },
  {
    title: "The right people",
    note: "Vision · not built yet",
    body: "We're building toward a Doud that connects you with makers, mentors and collaborators who can help bring your work to life.",
    quiet: true,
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
              className={`doud-possible__card${card.quiet ? " doud-possible__card--quiet" : ""}${card.clip ? " doud-possible__card--play" : ""}`}
            >
              {card.note ? <p className="doud-possible__note">{card.note}</p> : null}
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
            <h2 className="doud-possible__sheet-title" id="ooo-mode-title">
              {open.title}
            </h2>
            <DoudClip
              src={open.clip.src}
              poster={open.clip.poster}
              label={open.title}
              play="tap"
              className={open.native ? "doud-possible__film doud-possible__film--native" : "doud-possible__film"}
            />
          </div>
        </ScrollNoteSheet>
      ) : null}
    </section>
  );
}
