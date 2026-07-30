"use client";

import { useState } from "react";

type Props = {
  pages: string[];
  title?: string;
  className?: string;
};

/** Spreads two pages at a time with a book-flip turn. */
export function Ii1PdfBookFlip({ pages, title = "Portfolio", className = "" }: Props) {
  const spreads = Math.max(1, Math.ceil(pages.length / 2));
  const [spread, setSpread] = useState(0);
  const [turning, setTurning] = useState(false);

  const left = pages[spread * 2];
  const right = pages[spread * 2 + 1];

  function go(next: number) {
    if (turning) return;
    const clamped = Math.max(0, Math.min(spreads - 1, next));
    if (clamped === spread) return;
    setTurning(true);
    window.setTimeout(() => {
      setSpread(clamped);
      setTurning(false);
    }, 280);
  }

  return (
    <div className={`ii1-book ${className}`.trim()} aria-label={`${title} book`}>
      <div className="ii1-book__toolbar">
        <p className="ii1-book__title">{title}</p>
        <p className="ii1-book__count">
          Spread {spread + 1} / {spreads}
        </p>
      </div>

      <div className={`ii1-book__stage${turning ? " is-turning" : ""}`}>
        <button
          type="button"
          className="ii1-book__page ii1-book__page--left"
          onClick={() => go(spread - 1)}
          disabled={spread <= 0}
          aria-label="Previous spread"
        >
          {left ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={left} alt={`Page ${spread * 2 + 1}`} />
          ) : (
            <span className="ii1-book__blank" />
          )}
        </button>
        <div className="ii1-book__gutter" aria-hidden />
        <button
          type="button"
          className="ii1-book__page ii1-book__page--right"
          onClick={() => go(spread + 1)}
          disabled={spread >= spreads - 1}
          aria-label="Next spread"
        >
          {right ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={right} alt={`Page ${spread * 2 + 2}`} />
          ) : (
            <span className="ii1-book__blank" />
          )}
        </button>
      </div>

      <div className="ii1-book__scrub">
        <button
          type="button"
          className="ii1-book__nav"
          onClick={() => go(spread - 1)}
          disabled={spread <= 0}
          aria-label="Previous"
        >
          ‹
        </button>
        <input
          type="range"
          className="ii1-book__range"
          min={0}
          max={spreads - 1}
          value={spread}
          aria-label="Flip through portfolio"
          onChange={(e) => go(Number(e.target.value))}
        />
        <button
          type="button"
          className="ii1-book__nav"
          onClick={() => go(spread + 1)}
          disabled={spread >= spreads - 1}
          aria-label="Next"
        >
          ›
        </button>
      </div>
      <p className="ii1-book__hint">Click a page or scrub to flip the book</p>
    </div>
  );
}
