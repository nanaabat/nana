"use client";

import { useId, useState } from "react";
import { SCROLL_STORY_BEATS, actOneProgress } from "@/lib/landing/scroll-story";
import { SCROLL_STORY_HANDOFF_VH, SCROLL_STORY_TOTAL_VH } from "@/lib/landing/hero-handoff";

type Play =
  | { kind: "anchor"; id: string }
  | { kind: "story"; beat: string };

type Statement = {
  title: string;
  explanation: string;
  play?: Play;
};

const STATEMENTS: readonly Statement[] = [
  {
    title: "Don’t lose the afternoon.",
    explanation:
      "Doud remembers your design history, helping you recover earlier work without starting over.",
    play: { kind: "anchor", id: "workspace" },
  },
  {
    title: "More making. Less recovering.",
    explanation:
      "Doud helps develop and refine physical designs across tools, so you can spend more time creating.",
    play: { kind: "story", beat: "form" },
  },
  {
    title: "Fail without starting over.",
    explanation:
      "Explore different directions, return to earlier designs, and keep the possibilities you've created.",
    play: { kind: "story", beat: "back" },
  },
  {
    title: "Keep building.",
    explanation:
      "Move between tools, revisit decisions, and continue developing your ideas with their history intact.",
    play: { kind: "anchor", id: "hey-doud" },
  },
];

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function scrollToAnchor(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
}

/** Move the existing circular story to the beat that already demonstrates this line. */
function scrollToStoryBeat(beatId: string) {
  const section = document.getElementById("meet-doud");
  const beatIndex = SCROLL_STORY_BEATS.findIndex((beat) => beat.id === beatId);
  if (!section || beatIndex < 0) return;
  const progress = actOneProgress(beatIndex, 0.45);
  const viewportH = window.innerHeight;
  const total = Math.max(1, section.offsetHeight - viewportH);
  const handoffShare = SCROLL_STORY_HANDOFF_VH / SCROLL_STORY_TOTAL_VH;
  const scrolled = handoffShare + progress * (1 - handoffShare);
  const top = window.scrollY + section.getBoundingClientRect().top + scrolled * total;
  window.scrollTo({ top, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

function launch(play: Play) {
  if (play.kind === "anchor") scrollToAnchor(play.id);
  else scrollToStoryBeat(play.beat);
}

export function HomepagePossible() {
  const baseId = useId();
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section className="esi-possible" id="what-doud-makes-possible" aria-labelledby={`${baseId}-title`}>
      <h2 id={`${baseId}-title`} className="esi-possible__title">
        What Doud makes possible.
      </h2>
      <ol className="esi-possible__list">
        {STATEMENTS.map((statement, index) => {
          const expanded = open === index;
          const panelId = `${baseId}-panel-${index}`;
          return (
            <li key={statement.title} className="esi-possible__item">
              <p className="esi-possible__line">{statement.title}</p>
              <div className="esi-possible__actions">
                <button
                  type="button"
                  className="esi-possible__action"
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  onClick={() => setOpen(expanded ? null : index)}
                >
                  Expand
                </button>
                {statement.play ? (
                  <button type="button" className="esi-possible__action" onClick={() => launch(statement.play!)}>
                    Play
                  </button>
                ) : null}
              </div>
              <div id={panelId} className="esi-possible__panel" hidden={!expanded}>
                <p>{statement.explanation}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
