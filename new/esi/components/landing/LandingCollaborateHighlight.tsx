/**
 * Collaborate highlight — product UI mockup (not a flow diagram).
 * Reads like real software: one window, two people, one update.
 */

import { MergeCarSvg } from "@/components/landing/LandingMergeCarGraphic";

type Props = {
  /** Tighter layout for Look closer window. */
  compact?: boolean;
  /** Scroll-driven toast reveal (chapter 02). */
  toastVisible?: boolean;
  /** Scroll-driven car reveal (chapter 02). */
  carReveal?: boolean;
};

export function LandingCollaborateHighlight({
  compact = false,
  toastVisible,
  carReveal,
}: Props) {
  const showToast = toastVisible ?? true;
  const showCar = carReveal ?? true;
  return (
    <div
      className={`esi-hl-collab ${compact ? "esi-hl-collab--compact" : ""}`}
      aria-hidden
    >
      <div className="esi-hl-collab__window">
        <header className="esi-hl-collab__bar">
          <span className="esi-hl-collab__traffic">
            <span />
            <span />
            <span />
          </span>
          <span className="esi-hl-collab__file">project.cad</span>
          <span className="esi-hl-collab__people">
            <span className="esi-hl-collab__person">
              <span className="esi-hl-collab__avatar">Y</span>
              You
            </span>
            <span className="esi-hl-collab__person esi-hl-collab__person--live">
              <span className="esi-hl-collab__avatar">A</span>
              Alex
            </span>
          </span>
        </header>

        <div className="esi-hl-collab__body">
          <div
            className="esi-hl-collab__toast esi-cl-toast"
            style={
              toastVisible === undefined
                ? undefined
                : {
                    opacity: showToast ? 1 : 0,
                    transform: showToast ? "translateY(0)" : "translateY(-12px)",
                    transition: "opacity 0.35s ease-out, transform 0.35s ease-out",
                  }
            }
          >
            <span className="esi-hl-collab__toast-dot esi-cl-pulse" />
            <span>
              <strong>Alex added a window</strong>
              <span className="esi-hl-collab__toast-sub">You see it on your screen — same file</span>
            </span>
          </div>

          <div className="esi-hl-collab__viewport">
            <MergeCarSvg
              feature="both"
              readable
              className="esi-hl-collab__car"
              style={
                carReveal === undefined
                  ? undefined
                  : {
                      opacity: showCar ? 1 : 0.35,
                      transform: showCar ? "scale(1)" : "scale(0.96)",
                      transition: "opacity 0.5s ease-out, transform 0.5s ease-out",
                    }
              }
            />
          </div>

          <div className="esi-hl-collab__legend">
            <span>
              <span className="esi-hl-collab__dot" />
              You · door
            </span>
            <span>
              <span className="esi-hl-collab__dot esi-hl-collab__dot--live esi-cl-pulse" />
              Alex · window
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
