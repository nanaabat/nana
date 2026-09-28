"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

const STILLS = [
  {
    src: "/landing/doud-campus-chair.png",
    alt: "Three people making a wooden chair in a workshop, with the word doud and its definition",
  },
  {
    src: "/landing/doud-campus-shadow.png",
    alt: "A person moving a wooden chair whose shadow spells doud",
  },
  {
    src: "/landing/doud-campus-douding.png",
    alt: "A person building a wooden boat on a floor painted DOUDING",
  },
  {
    src: "/landing/doud-campus-floor.png",
    alt: "A person building a curved wooden frame on a floor painted DOUD",
  },
] as const;

function Chevron({ direction }: { direction: "prev" | "next" }) {
  return (
    <svg viewBox="0 0 12 20" aria-hidden className="esi-doud-strip__chevron-icon">
      <path
        d={direction === "prev" ? "M10 2 2 10l8 8" : "M2 2l8 8-8 8"}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Apple "Get to know iPhone" strip: tall cards, clipped next card, chevron paging.
 * Sits between the fashion film and Three chapters.
 */
export function LandingDoudCampusStrip() {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const syncEnds = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(max > 4 && el.scrollLeft < max - 4);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    syncEnds();
    el.addEventListener("scroll", syncEnds, { passive: true });
    const observer = new ResizeObserver(syncEnds);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", syncEnds);
      observer.disconnect();
    };
  }, [syncEnds]);

  const page = useCallback((direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const cards = [...el.querySelectorAll<HTMLElement>(".esi-doud-strip__card")];
    const first = cards[0];
    if (!first) return;
    const origin = first.offsetLeft;
    const stops = cards.map((card) => card.offsetLeft - origin);
    const current = el.scrollLeft;
    const epsilon = 8;
    const target =
      direction > 0
        ? (stops.find((stop) => stop > current + epsilon) ?? el.scrollWidth)
        : ([...stops].reverse().find((stop) => stop < current - epsilon) ?? 0);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: target, behavior: reduce ? "auto" : "smooth" });
  }, []);

  return (
    <section className="esi-doud-strip" aria-labelledby="doud-campus-strip-title">
      <div className="esi-doud-strip__copy">
        <p className="esi-doud-strip__eyebrow">DOUD CAMPUS</p>
        <h2 id="doud-campus-strip-title" className="esi-doud-strip__title">
          Whatcha <span className="esi-signature-text">douding</span>?
        </h2>
        <p className="esi-doud-strip__define">/du:d/ · noun · someone who makes something possible.</p>
        <p className="esi-doud-strip__body">For people who make things possible.</p>
      </div>

      <div className="esi-doud-strip__stage">
        <div
          ref={scrollerRef}
          className="esi-doud-strip__scroller"
          tabIndex={0}
          aria-label="Doud campus stills"
        >
          {STILLS.map((still) => (
            <figure key={still.src} className="esi-doud-strip__card">
              <img src={still.src} alt={still.alt} draggable={false} />
            </figure>
          ))}
        </div>

        {canPrev ? (
          <button
            type="button"
            className="esi-doud-strip__chevron esi-doud-strip__chevron--prev"
            aria-label="Previous stills"
            onClick={() => page(-1)}
          >
            <Chevron direction="prev" />
          </button>
        ) : null}
        {canNext ? (
          <button
            type="button"
            className="esi-doud-strip__chevron esi-doud-strip__chevron--next"
            aria-label="Next stills"
            onClick={() => page(1)}
          >
            <Chevron direction="next" />
          </button>
        ) : null}
      </div>

      <p className="esi-doud-strip__join">
        Students mid-make.{" "}
        <Link href="/joindoudcampus">Join Doud campus program</Link>.
      </p>
    </section>
  );
}
