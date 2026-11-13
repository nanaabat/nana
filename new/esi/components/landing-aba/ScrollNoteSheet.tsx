"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type NoteSheetMedia = {
  caption: string;
  kind?: "video" | "image";
  src?: string;
  poster?: string;
};

export type NoteSheet = {
  headline: readonly [string, string?];
  hero: NoteSheetMedia;
  tiles: readonly NoteSheetMedia[];
  pair: readonly [NoteSheetMedia, NoteSheetMedia];
};

const CLOSE_MS = 420;
const FOCUSABLE = 'button, [href], video[controls], [tabindex]:not([tabindex="-1"])';

/**
 * Full sheet that rises over the homepage. One scroll, one close button.
 * Media slots without a src render as quiet frames until visuals land.
 */
export function ScrollNoteSheet({
  sheet,
  children,
  onClose,
}: {
  sheet?: NoteSheet;
  children?: ReactNode;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [closing, setClosing] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  const requestClose = useCallback(() => {
    if (closing) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      onClose();
      return;
    }
    setClosing(true);
    window.setTimeout(onClose, CLOSE_MS);
  }, [closing, onClose]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mounted]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        requestClose();
        return;
      }
      if (e.key !== "Tab" || !rootRef.current) return;
      const items = Array.from(rootRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !rootRef.current.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !rootRef.current.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [requestClose]);

  if (!mounted) return null;

  const [lineOne, lineTwo] = sheet?.headline ?? ["", undefined];
  const plainHero = Boolean(sheet?.hero.src && sheet.hero.kind === "video");

  return createPortal(
    <div className="esi-note-sheet" data-state={closing ? "closing" : "open"} ref={rootRef}>
      <div className="esi-note-sheet__backdrop" aria-hidden="true" />
      <div
        className="esi-note-sheet__scroller"
        onClick={(e) => {
          if (e.target === e.currentTarget) requestClose();
        }}
      >
        <div
          className="esi-note-sheet__panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby={children ? "ooo-mode-title" : titleId}
        >
          {children ? (
            children
          ) : sheet ? (
            <>
              <h2 className="esi-note-sheet__headline" id={titleId}>
                <span>{lineOne}</span>
                {lineTwo ? <span>{lineTwo}</span> : null}
              </h2>

              <figure className="esi-note-sheet__hero" data-frame={plainHero ? "plain" : undefined}>
                <div className="esi-note-sheet__device">
                  <div className="esi-note-sheet__screen">
                    <SheetMedia media={sheet.hero} />
                  </div>
                </div>
                <figcaption className="esi-note-sheet__caption">{sheet.hero.caption}</figcaption>
              </figure>

              <ul className="esi-note-sheet__wall">
                {sheet.tiles.map((tile) => (
                  <li key={tile.caption} className="esi-note-sheet__tile">
                    <div className="esi-note-sheet__frame">
                      <SheetMedia media={tile} />
                    </div>
                    <p className="esi-note-sheet__caption">{tile.caption}</p>
                  </li>
                ))}
              </ul>

              <div className="esi-note-sheet__pair">
                {sheet.pair.map((panel) => (
                  <figure key={panel.caption} className="esi-note-sheet__pane">
                    <div className="esi-note-sheet__frame esi-note-sheet__frame--wide">
                      <SheetMedia media={panel} />
                    </div>
                    <figcaption className="esi-note-sheet__caption">{panel.caption}</figcaption>
                  </figure>
                ))}
              </div>
            </>
          ) : null}
        </div>
      </div>

      <button
        ref={closeRef}
        type="button"
        className="esi-note-sheet__close"
        aria-label="Close"
        onClick={requestClose}
      >
        <span className="esi-note-sheet__close-x" aria-hidden="true" />
      </button>
    </div>,
    document.body,
  );
}

function SheetMedia({ media }: { media: NoteSheetMedia }) {
  if (media.src && media.kind === "video") {
    return (
      <video
        className="esi-note-sheet__media"
        src={media.src}
        poster={media.poster}
        autoPlay
        muted
        loop
        playsInline
        aria-label={media.caption}
      />
    );
  }
  if (media.src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="esi-note-sheet__media" src={media.src} alt={media.caption} loading="lazy" />;
  }
  return (
    <span className="esi-note-sheet__placeholder" aria-hidden="true">
      {media.kind === "video" ? "Video proof soon" : "Visual soon"}
    </span>
  );
}
