"use client";

import { useEffect, useState } from "react";
import "@/app/ii1-mark.css";
import {
  II1_MARK_STORY_MS,
  II1_MARK_WORD_MS,
  pickIi1WelcomeWord,
} from "@/lib/ii1/welcome-words";

export type Ii1MarkMode = "hero" | "compact" | "still";

type Props = {
  className?: string;
  /**
   * hero: welcome story, then spell a welcome word, then II.I again.
   * compact: feed chrome, play once then rest.
   * still: static lockup.
   */
  mode?: Ii1MarkMode;
  /** @deprecated use mode="compact" */
  compact?: boolean;
};

/**
 * II.I living mark. Only four actors: I₁, I₂, lime ·, I₃.
 * Hero remounts each story cycle, then briefly spells a welcome word.
 */
export function Ii1AnimatedMark({ className = "", mode, compact = false }: Props) {
  const resolved: Ii1MarkMode = mode ?? (compact ? "compact" : "hero");
  const [loopKey, setLoopKey] = useState(0);
  const [phase, setPhase] = useState<"story" | "word">("story");
  const [word, setWord] = useState("Welcome");

  useEffect(() => {
    if (resolved !== "hero") return;
    let cancelled = false;
    let storyTimer: number | undefined;
    let wordTimer: number | undefined;

    const runStory = () => {
      if (cancelled) return;
      setPhase("story");
      setLoopKey((k) => k + 1);
      storyTimer = window.setTimeout(() => {
        if (cancelled) return;
        setWord(pickIi1WelcomeWord());
        setPhase("word");
        wordTimer = window.setTimeout(() => {
          if (cancelled) return;
          runStory();
        }, II1_MARK_WORD_MS);
      }, II1_MARK_STORY_MS);
    };

    runStory();
    return () => {
      cancelled = true;
      if (storyTimer) window.clearTimeout(storyTimer);
      if (wordTimer) window.clearTimeout(wordTimer);
    };
  }, [resolved]);

  const cls = [
    "ii1-live",
    resolved === "compact" ? "ii1-live--compact" : "",
    resolved === "still" ? "ii1-live--still" : "",
    resolved === "hero" ? "ii1-live--hero" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (resolved === "hero" && phase === "word") {
    return (
      <div className={`ii1-live-word ${className}`.trim()} role="img" aria-label={word}>
        <span className="ii1-live-word__text" key={word}>
          {word}
        </span>
      </div>
    );
  }

  return (
    <svg
      key={resolved === "hero" ? `ii1-hero-${loopKey}` : "ii1-mark"}
      className={cls}
      viewBox="0 0 480 300"
      role="img"
      aria-label="II.I"
    >
      <g className="ii1-live__char ii1-live__char--a">
        <rect className="ii1-live__i" x="171" y="76" width="20" height="100" rx="3.5" />
      </g>
      <g className="ii1-live__char ii1-live__char--b">
        <rect className="ii1-live__i" x="209" y="76" width="20" height="100" rx="3.5" />
      </g>
      <rect className="ii1-live__dot" x="247" y="160" width="16" height="16" rx="4" />
      <g className="ii1-live__char ii1-live__char--c">
        <rect className="ii1-live__i" x="281" y="76" width="20" height="100" rx="3.5" />
      </g>
    </svg>
  );
}
