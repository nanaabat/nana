"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  II1_PROCESS_MAX_STEPS,
  II1_PROCESS_MAX_TYPES,
  cellAt,
  filledStepIndicesOnType,
  processTypeCount,
  type Ii1ProcessStamp,
} from "@/lib/morpho/post-formats";

function padIndex(i: number): string {
  return String(i + 1).padStart(2, "0");
}

function CellMedia({
  url,
  mediaKind,
}: {
  url?: string;
  mediaKind?: "image" | "video" | "pdf";
}) {
  if (url) {
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" className="ii1-process__cell-media" />
        {mediaKind === "video" ? (
          <span className="ii1-process__cell-video" aria-hidden>
            ▶
          </span>
        ) : null}
      </>
    );
  }
  return <span className="ii1-process__cell-empty" aria-hidden />;
}

export type Ii1ProcessMatrixProps = {
  stamps: Ii1ProcessStamp[];
  stepIndex: number;
  typeIndex: number;
  playing: boolean;
  canAddProcess?: boolean;
  continuingProcess?: boolean;
  /** Compact chrome for immersive viewer. */
  variant?: "card" | "immersive";
  /**
   * `single` (default): one face plus S filmstrip and T chips.
   * `matrix`: triptych on the main stage; navigator is one filmstrip per lane
   * (same cells as look 1, stacked), with a horizontal scrollbar when S overflows.
   */
  look?: "single" | "matrix";
  /**
   * Follows `look` when omitted: look 1 is one filmstrip plus lane circles,
   * look 3 is one filmstrip per lane. Do not force lanes onto look 1.
   */
  stripMode?: "active-lane" | "lanes";
  /**
   * Declared T count, including empty lanes. Create and collab keep holes in the strip
   * even when some faces are still unfilled.
   */
  laneCount?: number;
  /** Focal media (or stage). Navigator hugs it quietly. */
  children?: ReactNode;
  onSelectStep: (index: number) => void;
  onSelectType: (index: number) => void;
  /** Select both axes at once. */
  onSelectCell?: (stepIndex: number, typeIndex: number) => void;
  onNudgeStep: (direction: 1 | -1) => void;
  onNudgeType: (direction: 1 | -1) => void;
  onTogglePlay: () => void;
  onAddStep?: () => void;
  onAddType?: () => void;
  /** Owner tapped an empty cell: fill that hole. */
  onFillEmptyCell?: (stepIndex: number, typeIndex: number) => void;
};

/**
 * Quiet XY navigator: no T/S names on chrome.
 * Single look: one face, T chips, S filmstrip.
 * Matrix look: triptych on the main stage, one filmstrip per lane under it (same cells as look 1).
 */
export function Ii1ProcessMatrix({
  stamps,
  stepIndex,
  typeIndex,
  playing,
  canAddProcess = false,
  continuingProcess = false,
  variant = "card",
  look = "single",
  stripMode,
  laneCount,
  children,
  onSelectStep,
  onSelectType,
  onSelectCell,
  onNudgeStep,
  onNudgeType,
  onTogglePlay,
  onAddStep,
  onAddType,
  onFillEmptyCell,
}: Ii1ProcessMatrixProps) {
  const xStackRef = useRef<HTMLDivElement | null>(null);
  const [showScrubHint, setShowScrubHint] = useState(false);
  const typeCount = Math.max(1, laneCount ?? processTypeCount(stamps));
  const filledOnType = filledStepIndicesOnType(stamps, typeIndex);
  const matrixLook = look === "matrix";
  const laneStrips = stripMode === "lanes" || (stripMode == null && matrixLook);
  const showY = stamps.length > 0 && !matrixLook && !laneStrips && (typeCount > 1 || Boolean(canAddProcess && onAddType));
  const showXBar = stamps.length > 0;
  const canPlay = laneStrips || matrixLook ? stamps.length > 1 : filledOnType.length > 1;
  const useDots = !matrixLook && stamps.length > 12;
  const teachScrub = variant === "card" && canPlay;

  useEffect(() => {
    if (!teachScrub || typeof window === "undefined") return;
    try {
      if (localStorage.getItem("ii1-scrub-hint-seen") === "1") return;
    } catch {
      return;
    }
    setShowScrubHint(true);
  }, [teachScrub]);

  function dismissScrubHint() {
    setShowScrubHint(false);
    try {
      localStorage.setItem("ii1-scrub-hint-seen", "1");
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    const stack = xStackRef.current;
    if (!stack) return;
    const active = stack.querySelector<HTMLElement>(
      ".ii1-process__x-cell.is-active, .ii1-process__st-cell.is-col-on, .ii1-process__dot.is-active",
    );
    if (!active) return;
    // Scroll only the filmstrip. scrollIntoView jumps the whole Explore page onto that post.
    const rowLeft = stack.getBoundingClientRect().left;
    const cellLeft = active.getBoundingClientRect().left;
    const target =
      stack.scrollLeft + (cellLeft - rowLeft) - stack.clientWidth / 2 + active.clientWidth / 2;
    stack.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  }, [stepIndex, typeIndex]);

  function onBoardKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      onNudgeStep(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onNudgeStep(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      onNudgeType(-1);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      onNudgeType(1);
    } else if (e.key === " " || e.key === "Enter") {
      if (canPlay) {
        e.preventDefault();
        onTogglePlay();
      }
    }
  }

  return (
    <section
      className={`ii1-process ii1-process--quiet ii1-process--nameless ii1-process--${variant}${
        children ? " ii1-process--with-media" : ""
      }${matrixLook ? " ii1-process--st-matrix" : ""}${laneStrips ? " ii1-process--lane-strips" : ""}`}
      aria-label="Process navigator"
      tabIndex={0}
      onKeyDown={onBoardKeyDown}
    >
      <div className="ii1-process__viewport">
        {showY ? (
          <aside className="ii1-process__y" aria-label="Lanes">
            {typeCount > 0 ? (
              <div className="ii1-process__y-chips" role="list">
                {Array.from({ length: typeCount }, (_, i) => {
                  const on = i === typeIndex;
                  const cell = cellAt(stamps, stepIndex, i);
                  return (
                    <button
                      key={`type-${i}`}
                      type="button"
                      role="listitem"
                      className={`ii1-process__y-chip${on ? " is-active" : ""}${
                        cell ? "" : " is-empty"
                      }`}
                      onClick={() => {
                        if (!cell && canAddProcess && onFillEmptyCell) {
                          onFillEmptyCell(stepIndex, i);
                          return;
                        }
                        if (onSelectCell) onSelectCell(stepIndex, i);
                        else onSelectType(i);
                      }}
                      aria-label={
                        !cell && canAddProcess ? `Fill lane ${i + 1}` : `Lane ${i + 1}`
                      }
                      aria-current={on ? "true" : undefined}
                    >
                      <span className="ii1-process__y-chip-mark" aria-hidden />
                    </button>
                  );
                })}
              </div>
            ) : null}
            {canAddProcess && onAddType ? (
              <button
                type="button"
                className="ii1-process__axis-add ii1-process__axis-add--y"
                onClick={onAddType}
                disabled={continuingProcess || typeCount >= II1_PROCESS_MAX_TYPES}
                aria-label="Add next lane"
                title={
                  typeCount >= II1_PROCESS_MAX_TYPES
                    ? `Max ${II1_PROCESS_MAX_TYPES}`
                    : "Add after the last lane"
                }
              >
                <span aria-hidden>+</span>
              </button>
            ) : null}
          </aside>
        ) : null}

        {children ? <div className="ii1-process__media">{children}</div> : null}
      </div>

      {showXBar ? (
        <div className="ii1-process__xbar">
          {showScrubHint ? (
            <p className="ii1-process__scrub-hint" role="status">
              Scrub the filmstrip, or Play through the process.{" "}
              <button type="button" className="ii1-process__scrub-hint-dismiss" onClick={dismissScrubHint}>
                Got it
              </button>
            </p>
          ) : null}
          <p className="ii1-process__meta" aria-live="polite">
            <span>
              {stepIndex + 1}
              <span className="ii1-process__meta-sep">/</span>
              {stamps.length}
            </span>
          </p>

          <div className="ii1-process__x-row">
            {canPlay ? (
              <button
                type="button"
                className="ii1-process__play"
                aria-pressed={playing}
                aria-label={playing ? "Pause" : "Play"}
                title={playing ? "Pause" : "Play"}
                onClick={() => {
                  dismissScrubHint();
                  onTogglePlay();
                }}
              >
                <span aria-hidden>{playing ? "❚❚" : "▶"}</span>
              </button>
            ) : null}

            {laneStrips ? (
              <div
                ref={xStackRef}
                className="ii1-process__strips"
                role="grid"
                aria-label="Lane filmstrips"
              >
                {Array.from({ length: typeCount }, (_, t) => (
                  <div
                    key={`strip-${t}`}
                    className="ii1-process__x-stack ii1-process__x-stack--lane"
                    role="row"
                    aria-label={`Lane ${t + 1}`}
                  >
                    {stamps.map((stamp, s) => {
                      const cell = cellAt(stamps, s, t);
                      const colOn = s === stepIndex;
                      const cellOn = colOn && t === typeIndex;
                      return (
                        <button
                          key={`${stamp.id}-${t}`}
                          type="button"
                          role="gridcell"
                          className={`ii1-process__x-cell${cellOn ? " is-active" : ""}${
                            colOn && !cellOn ? " is-col-on" : ""
                          }${cell ? "" : " is-empty"}`}
                          onClick={() => {
                            if (!cell && canAddProcess && onFillEmptyCell) {
                              onFillEmptyCell(s, t);
                              return;
                            }
                            if (onSelectCell) onSelectCell(s, t);
                            else {
                              onSelectStep(s);
                              onSelectType(t);
                            }
                          }}
                          aria-label={
                            !cell && canAddProcess
                              ? `Fill lane ${t + 1}, moment ${padIndex(s)}`
                              : `Lane ${t + 1}, moment ${padIndex(s)}`
                          }
                          aria-current={cellOn ? "true" : undefined}
                        >
                          <CellMedia url={cell?.url} mediaKind={cell?.mediaKind} />
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            ) : (
            <div
              ref={xStackRef}
              className={`ii1-process__x-stack${useDots ? " ii1-process__x-stack--dots" : ""}`}
              role="list"
              aria-label="Moments"
            >
              {stamps.map((s, i) => {
                const on = i === stepIndex;
                const cell = cellAt(stamps, i, typeIndex);
                const onCellClick = () => {
                  if (!cell && canAddProcess && onFillEmptyCell) {
                    onFillEmptyCell(i, typeIndex);
                    return;
                  }
                  onSelectStep(i);
                };
                if (useDots) {
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="listitem"
                      className={`ii1-process__dot${on ? " is-active" : ""}${
                        cell ? "" : " is-empty"
                      }`}
                      onClick={onCellClick}
                      aria-label={!cell && canAddProcess ? `Fill ${padIndex(i)}` : padIndex(i)}
                      aria-current={on ? "true" : undefined}
                    />
                  );
                }
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="listitem"
                    className={`ii1-process__x-cell${on ? " is-active" : ""}${
                      cell ? "" : " is-empty"
                    }`}
                    onClick={onCellClick}
                    aria-label={!cell && canAddProcess ? `Fill ${padIndex(i)}` : padIndex(i)}
                    aria-current={on ? "true" : undefined}
                  >
                    <CellMedia url={cell?.url} mediaKind={cell?.mediaKind} />
                  </button>
                );
              })}
            </div>
            )}

            {laneStrips && canAddProcess && onAddType ? (
              <button
                type="button"
                className="ii1-process__axis-add ii1-process__axis-add--y"
                onClick={onAddType}
                disabled={continuingProcess || typeCount >= II1_PROCESS_MAX_TYPES}
                aria-label="Add next lane"
                title={
                  typeCount >= II1_PROCESS_MAX_TYPES
                    ? `Max ${II1_PROCESS_MAX_TYPES}`
                    : "Add after the last lane"
                }
              >
                <span aria-hidden>+</span>
              </button>
            ) : null}

            {canAddProcess && onAddStep ? (
              <button
                type="button"
                className="ii1-process__axis-add ii1-process__axis-add--x"
                onClick={onAddStep}
                disabled={continuingProcess || stamps.length >= II1_PROCESS_MAX_STEPS}
                aria-label="Add next moment"
                title={
                  stamps.length >= II1_PROCESS_MAX_STEPS
                    ? `Max ${II1_PROCESS_MAX_STEPS}`
                    : "Add after the last moment"
                }
              >
                <span aria-hidden>+</span>
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
