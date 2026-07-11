"use client";

import { useEffect, useState } from "react";

type Props = {
  quotes: readonly string[];
  caption: string;
  /** CSS prefix: careers or enterprise hero-grid visual classes. */
  variant?: "careers" | "enterprise";
};

const CYCLE_MS = 3200;

export function FounderQuoteCard({
  quotes,
  caption,
  variant = "careers",
}: Props) {
  const [index, setIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (reduceMotion || quotes.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % quotes.length);
    }, CYCLE_MS);
    return () => window.clearInterval(id);
  }, [reduceMotion, quotes.length]);

  const active = reduceMotion ? 0 : index;
  const quote = quotes[active] ?? quotes[0];
  const root =
    variant === "enterprise"
      ? "esi-enterprise-hero-grid"
      : "esi-careers-hero-grid";

  return (
    <div className={`${root}__visual`} aria-hidden>
      <div
        className={`${root}__visual-frame esi-founder-quote-card${reduceMotion ? "" : " is-live"}`}
      >
        <div className={`${root}__visual-chrome`}>
          <span />
          <span />
          <span />
        </div>
        <div className={`${root}__visual-tabs`}>
          {quotes.length > 1 ? (
            quotes.map((_, i) => (
              <span key={i} className={i === active ? "is-active" : undefined}>
                {String(i + 1).padStart(2, "0")}
              </span>
            ))
          ) : (
            <span className="is-active">Story</span>
          )}
        </div>
        <blockquote key={quote} className="esi-founder-quote-card__quote">
          {quote}
        </blockquote>
        <p className={`${root}__visual-caption`}>{caption}</p>
      </div>
    </div>
  );
}
