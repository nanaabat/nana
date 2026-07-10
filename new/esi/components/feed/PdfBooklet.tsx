"use client";

import { useEffect, useState } from "react";

type PdfBookletProps = {
  /** PDF url or data-url */
  src?: string;
  /** Optional pre-rasterized pages (preferred for flip) */
  pages?: string[];
  /** Locked II.I aspect ratio css, e.g. "1.91 / 1" */
  aspectRatio?: string;
  className?: string;
  /** Hint page count when only a PDF url is known */
  pageCountHint?: number;
};

/**
 * II.I PDF booklet — pages flip like a book.
 * Prefers raster `pages`; falls back to PDF `#page=N` inside a flip stage.
 */
export function PdfBooklet({
  src,
  pages = [],
  aspectRatio = "1.91 / 1",
  className,
  pageCountHint = 6,
}: PdfBookletProps) {
  const sheetCount = pages.length > 0 ? pages.length : Math.max(2, pageCountHint);
  const [index, setIndex] = useState(0);
  const [flip, setFlip] = useState<"idle" | "next" | "prev">("idle");

  useEffect(() => {
    if (flip === "idle") return;
    const t = window.setTimeout(() => setFlip("idle"), 520);
    return () => window.clearTimeout(t);
  }, [flip]);

  function go(dir: "next" | "prev") {
    if (flip !== "idle") return;
    setFlip(dir);
    setIndex((i) => {
      if (dir === "next") return (i + 1) % sheetCount;
      return (i - 1 + sheetCount) % sheetCount;
    });
  }

  const pageSrc = pages[index];
  const pdfPageSrc = src ? `${src}#page=${index + 1}` : undefined;

  return (
    <div
      className={`iii-booklet${className ? ` ${className}` : ""}`}
      style={{ aspectRatio }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className={`iii-booklet__stage${flip !== "idle" ? ` is-flip-${flip}` : ""}`}>
        <div className="iii-booklet__sheet">
          {pageSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={pageSrc} alt="" className="iii-booklet__page" />
          ) : pdfPageSrc ? (
            <iframe title="Booklet page" src={pdfPageSrc} className="iii-booklet__page iii-booklet__page--pdf" />
          ) : (
            <div className="iii-booklet__empty">Booklet</div>
          )}
        </div>
        <div className="iii-booklet__spine" aria-hidden />
      </div>

      <div className="iii-booklet__bar">
        <button type="button" className="iii-booklet__nav" onClick={() => go("prev")} aria-label="Previous page">
          ‹
        </button>
        <span className="iii-booklet__count">
          {index + 1} / {sheetCount}
        </span>
        <button type="button" className="iii-booklet__nav" onClick={() => go("next")} aria-label="Next page">
          ›
        </button>
      </div>

      <button type="button" className="iii-booklet__hot iii-booklet__hot--left" onClick={() => go("prev")} aria-label="Flip back" />
      <button type="button" className="iii-booklet__hot iii-booklet__hot--right" onClick={() => go("next")} aria-label="Flip forward" />
    </div>
  );
}
