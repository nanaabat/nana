/**
 * Collaborate highlight — product UI mockup (not a flow diagram).
 * Reads like real software: one window, two people, one update.
 */

import type { CSSProperties } from "react";
import { MergeCarSvg, type MergeCarPalette } from "@/components/landing-aba/LandingMergeCarGraphic";
import { clamp01, easeOutBack, impactFlash } from "@/lib/motion/anime-ease";

type Props = {
  compact?: boolean;
  /** 0..1 scroll beat — staged: door → Alex live → window → toast. */
  progress?: number;
  toastVisible?: boolean;
  carReveal?: boolean;
  anime?: boolean;
  palette?: MergeCarPalette;
};

export function LandingCollaborateHighlight({
  compact = false,
  progress,
  toastVisible,
  carReveal,
  anime = false,
  palette = "light",
}: Props) {
  const staged = progress !== undefined;
  const p = staged ? clamp01(progress) : 1;

  const alexLive = staged ? p > 0.16 : true;
  const windowPop = staged ? clamp01((p - 0.32) / 0.3) : carReveal === false ? 0 : 1;
  const windowPopEased = easeOutBack(windowPop);
  const toastReveal = staged ? clamp01((p - 0.52) / 0.32) : toastVisible === false ? 0 : 1;
  const toastRevealEased = easeOutBack(toastReveal);
  const syncFlash = staged ? impactFlash(p, 0.38, 0.14) : 0;

  const showToast = staged ? toastReveal > 0.02 : (toastVisible ?? true);
  const feature = windowPop > 0.12 ? "both" : "door";

  const toastClass = anime && showToast ? " esi-anime-toast" : !staged && toastVisible === undefined ? " esi-cl-toast" : "";
  const carClass = anime && windowPop > 0.5 ? " esi-anime-car" : "";

  return (
    <div
      className={`esi-hl-collab ${compact ? "esi-hl-collab--compact" : ""}${staged ? " esi-hl-collab--staged" : ""}`}
      style={staged ? ({ "--collab-beat": p } as CSSProperties) : undefined}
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
            <span className={`esi-hl-collab__person${!alexLive ? " is-idle" : ""}`}>
              <span className="esi-hl-collab__avatar">Y</span>
              You
            </span>
            <span
              className={`esi-hl-collab__person esi-hl-collab__person--live${alexLive ? " is-syncing" : ""}${windowPop > 0.5 ? " is-landed" : ""}`}
            >
              <span className="esi-hl-collab__avatar">A</span>
              Alex
              {alexLive && windowPop < 0.5 ? <span className="esi-hl-collab__live-ping" aria-hidden /> : null}
            </span>
          </span>
        </header>

        <div className="esi-hl-collab__body">
          <div
            className={`esi-hl-collab__toast${toastClass}${showToast ? " is-visible" : ""}`}
            style={
              staged
                ? {
                    opacity: toastRevealEased,
                    transform: `translateY(${(1 - toastRevealEased) * -16}px) scale(${0.9 + toastRevealEased * 0.1})`,
                    pointerEvents: toastReveal > 0.5 ? "auto" : "none",
                  }
                : toastVisible === undefined
                  ? undefined
                  : {
                      opacity: showToast ? 1 : 0,
                      transform: showToast ? "translateY(0) scale(1)" : "translateY(-14px) scale(0.9)",
                      transition: anime
                        ? undefined
                        : "opacity 0.35s ease-out, transform 0.35s ease-out",
                      pointerEvents: showToast ? "auto" : "none",
                    }
            }
          >
            <span className="esi-hl-collab__toast-dot esi-cl-pulse" />
            <span>
              <strong>Alex added a window</strong>
              <span className="esi-hl-collab__toast-sub">You see it on your screen. Same file.</span>
            </span>
          </div>

          {syncFlash > 0 ? (
            <svg className="esi-hl-collab__sync-beam" viewBox="0 0 360 200" aria-hidden style={{ opacity: syncFlash }}>
              <path
                d="M 300 28 C 260 60, 200 72, 168 108"
                fill="none"
                stroke="#c42d5a"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray="4 6"
              />
            </svg>
          ) : null}

          <div
            className="esi-hl-collab__viewport"
            style={
              staged
                ? ({
                    "--window-pop": windowPopEased,
                  } as CSSProperties)
                : undefined
            }
          >
            {windowPop > 0.08 ? (
              <span
                className="esi-hl-collab__window-ring"
                style={{
                  opacity: windowPopEased * 0.95,
                  transform: `scale(${0.72 + windowPopEased * 0.28})`,
                }}
                aria-hidden
              />
            ) : null}
            {anime && windowPop > 0.5 ? (
              <svg className="esi-hl-collab__speed-lines" viewBox="0 0 360 120" aria-hidden>
                {Array.from({ length: 7 }, (_, i) => (
                  <line
                    key={i}
                    x1={40 + i * 44}
                    y1={24 + (i % 2) * 36}
                    x2={110 + i * 44}
                    y2={24 + (i % 2) * 36}
                  />
                ))}
              </svg>
            ) : null}
            <MergeCarSvg
              feature={feature}
              readable
              palette={palette}
              className={`esi-hl-collab__car${carClass}`}
              style={
                staged
                  ? {
                      opacity: 0.55 + windowPopEased * 0.45,
                      transform: `scale(${0.94 + windowPopEased * 0.06})`,
                    }
                  : carReveal === undefined
                    ? undefined
                    : {
                        opacity: carReveal ? 1 : 0.3,
                        transform: carReveal ? "scale(1)" : "scale(0.92)",
                        transition: anime
                          ? undefined
                          : "opacity 0.5s ease-out, transform 0.5s ease-out",
                      }
              }
            />
          </div>

          <div className="esi-hl-collab__legend">
            <span className={windowPop < 0.5 ? "is-primary" : ""}>
              <span className="esi-hl-collab__dot" />
              You · door
            </span>
            <span
              className={windowPop > 0.2 ? "is-primary" : ""}
              style={staged ? { opacity: 0.35 + windowPopEased * 0.65 } : undefined}
            >
              <span className={`esi-hl-collab__dot esi-hl-collab__dot--live${windowPop > 0.45 ? " esi-cl-pulse" : ""}`} />
              Alex · window
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
