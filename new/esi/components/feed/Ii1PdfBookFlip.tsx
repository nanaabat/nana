"use client";

import { useMemo, useState } from "react";

export type Ii1PdfViewMode = "page" | "spread";

type Props = {
  pages: string[];
  title?: string;
  className?: string;
  /** Default view: one page, or two-page book spread. PDF only supports 1 or 2. */
  initialMode?: Ii1PdfViewMode;
};

/** PDF book: page (1) or two-page spread (2). No triptych / 1/3 look. */
export function Ii1PdfBookFlip({
  pages,
  title = "Portfolio",
  className = "",
  initialMode = "spread",
}: Props) {
  const [mode, setMode] = useState<Ii1PdfViewMode>(initialMode);
  const [index, setIndex] = useState(0);
  const [turning, setTurning] = useState(false);

  const pageCount = Math.max(1, pages.length);
  const unitCount = mode === "spread" ? Math.max(1, Math.ceil(pageCount / 2)) : pageCount;
  const safeIndex = Math.min(index, unitCount - 1);

  const { left, right, label } = useMemo(() => {
    if (mode === "page") {
      const src = pages[safeIndex];
      return {
        left: src,
        right: null as string | null,
        label: `Page ${safeIndex + 1} / ${pageCount}`,
      };
    }
    const leftSrc = pages[safeIndex * 2];
    const rightSrc = pages[safeIndex * 2 + 1] ?? null;
    return {
      left: leftSrc,
      right: rightSrc,
      label: `Spread ${safeIndex + 1} / ${unitCount}`,
    };
  }, [mode, pages, safeIndex, pageCount, unitCount]);

  function go(next: number) {
    if (turning) return;
    const clamped = Math.max(0, Math.min(unitCount - 1, next));
    if (clamped === safeIndex) return;
    setTurning(true);
    window.setTimeout(() => {
      setIndex(clamped);
      setTurning(false);
    }, 280);
  }

  function setViewMode(next: Ii1PdfViewMode) {
    if (next === mode) return;
    if (mode === "page" && next === "spread") {
      setIndex(Math.floor(safeIndex / 2));
    } else if (mode === "spread" && next === "page") {
      setIndex(safeIndex * 2);
    }
    setMode(next);
  }

  return (
    <div className={`ii1-book ${className}`.trim()} aria-label={`${title} book`}>
      <div className="ii1-book__toolbar">
        <p className="ii1-book__title">{title}</p>
        <div className="ii1-book__tools">
          <div className="ii1-book__modes" role="group" aria-label="PDF view">
            <button
              type="button"
              className={`ii1-book__mode${mode === "page" ? " is-active" : ""}`}
              aria-pressed={mode === "page"}
              aria-label="One page"
              title="One page"
              onClick={() => setViewMode("page")}
            >
              1
            </button>
            <button
              type="button"
              className={`ii1-book__mode${mode === "spread" ? " is-active" : ""}`}
              aria-pressed={mode === "spread"}
              aria-label="Two-page spread"
              title="Two-page spread"
              onClick={() => setViewMode("spread")}
            >
              2
            </button>
          </div>
          <p className="ii1-book__count">{label}</p>
        </div>
      </div>

      <div
        className={`ii1-book__stage${turning ? " is-turning" : ""}${
          mode === "page" ? " is-page" : " is-spread"
        }`}
      >
        <button
          type="button"
          className="ii1-book__page ii1-book__page--left"
          onClick={() => go(safeIndex - 1)}
          disabled={safeIndex <= 0}
          aria-label={mode === "page" ? "Previous page" : "Previous spread"}
        >
          {left ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={left}
              alt={
                mode === "page"
                  ? `Page ${safeIndex + 1}`
                  : `Page ${safeIndex * 2 + 1}`
              }
            />
          ) : (
            <span className="ii1-book__blank" />
          )}
        </button>
        {mode === "spread" ? (
          <>
            <div className="ii1-book__gutter" aria-hidden />
            <button
              type="button"
              className="ii1-book__page ii1-book__page--right"
              onClick={() => go(safeIndex + 1)}
              disabled={safeIndex >= unitCount - 1}
              aria-label="Next spread"
            >
              {right ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={right} alt={`Page ${safeIndex * 2 + 2}`} />
              ) : (
                <span className="ii1-book__blank" />
              )}
            </button>
          </>
        ) : null}
      </div>

      <div className="ii1-book__scrub">
        <button
          type="button"
          className="ii1-book__nav"
          onClick={() => go(safeIndex - 1)}
          disabled={safeIndex <= 0}
          aria-label="Previous"
        >
          ‹
        </button>
        <input
          type="range"
          className="ii1-book__range"
          min={0}
          max={Math.max(0, unitCount - 1)}
          value={safeIndex}
          aria-label={mode === "page" ? "Scrub pages" : "Scrub spreads"}
          onChange={(e) => go(Number(e.target.value))}
        />
        <button
          type="button"
          className="ii1-book__nav"
          onClick={() => go(safeIndex + 1)}
          disabled={safeIndex >= unitCount - 1}
          aria-label="Next"
        >
          ›
        </button>
      </div>
      <p className="ii1-book__hint">
        {mode === "page"
          ? "One page. Use 2 for a spread. Process look is the 1 / 3 control above."
          : "Spread of 2. Use 1 for a single page. Process look is the 1 / 3 control above."}
      </p>
    </div>
  );
}
