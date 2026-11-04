"use client";

import { useEffect, useState } from "react";
import { FOUNDER_CREDENTIALS, FOUNDER_NAME_LINE } from "@/lib/careers/careers-content";

type Props = {
  quotes: readonly string[];
  /** @deprecated Unused: cards are quote-only. */
  caption?: string;
  /** CSS prefix: careers or enterprise hero-grid visual classes. */
  variant?: "careers" | "enterprise";
};

const CYCLE_MS = 3200;

export function FounderQuoteCard({
  quotes,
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
  const quote = quotes[active] ?? quotes[0] ?? "";
  const root =
    variant === "enterprise"
      ? "esi-enterprise-hero-grid"
      : "esi-careers-hero-grid";

  return (
    <div className={`${root}__visual`} aria-hidden>
      <div className={`${root}__visual-frame esi-founder-quote-card`}>
        <blockquote
          key={quote}
          className={`esi-founder-quote-card__quote${reduceMotion || quotes.length <= 1 ? "" : " is-live"}`}
        >
          {quote}
        </blockquote>
        <p className="esi-founder-quote-card__attr">
          {FOUNDER_NAME_LINE}
          <span className="esi-founder-quote-card__creds">{FOUNDER_CREDENTIALS}</span>
        </p>
      </div>
    </div>
  );
}
