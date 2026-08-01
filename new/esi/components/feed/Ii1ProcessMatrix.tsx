"use client";

import {
  useEffect,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  II1_PROCESS_MAX_STEPS,
  II1_PROCESS_MAX_TYPES,
  cellAt,
  filledStepIndicesOnType,
  nextFilledStepOnType,
  processTypeCount,
  processTypeLabel,
  type Ii1ProcessStamp,
} from "@/lib/morpho/post-formats";

function padIndex(i: number): string {
  return String(i + 1).padStart(2, "0");
}

function Chevron({ dir }: { dir: "left" | "right" | "up" | "down" }) {
  const d =
    dir === "left"
      ? "M15 6 9 12l6 6"
      : dir === "right"
        ? "M9 6l6 6-6 6"
        : dir === "up"
          ? "M6 15l6-6 6 6"
          : "M6 9l6 6 6-6";
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d={d}
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CellMedia({
  url,
  mediaKind,
  emptyLabel,
}: {
  url?: string;
  mediaKind?: "image" | "video" | "pdf";
  emptyLabel?: string;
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
  return (
    <span className="ii1-process__cell-empty" aria-hidden>
      {emptyLabel ? <em>{emptyLabel}</em> : null}
    </span>
  );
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
  /** Focal media (or stage). When set, Y sits beside it and X scrub sits under it. */
  children?: ReactNode;
  onSelectStep: (index: number) => void;
  onSelectType: (index: number) => void;
  /** Select both axes at once (matrix map). */
  onSelectCell?: (stepIndex: number, typeIndex: number) => void;
  onNudgeStep: (direction: 1 | -1) => void;
  onNudgeType: (direction: 1 | -1) => void;
  onTogglePlay: () => void;
  onAddStep?: () => void;
  onAddType?: () => void;
};

/**
 * XY Time Machine navigator: X = moments over time, Y = experience tracks.
 * Focal media stays king; scrubbers and a tiny map sit tight against it.
 * Cursor state lives in the parent card/viewer.
 */
export function Ii1ProcessMatrix({
  stamps,
  stepIndex,
  typeIndex,
  playing,
  canAddProcess = false,
  continuingProcess = false,
  variant = "card",
  children,
  onSelectStep,
  onSelectType,
  onSelectCell,
  onNudgeStep,
  onNudgeType,
  onTogglePlay,
  onAddStep,
  onAddType,
}: Ii1ProcessMatrixProps) {
  const xStackRef = useRef<HTMLDivElement | null>(null);
  const typeCount = processTypeCount(stamps);
  const hasTypes = typeCount > 1 || canAddProcess;
  const filledOnType = filledStepIndicesOnType(stamps, typeIndex);
  const experienceLabel = processTypeLabel(stamps, typeIndex);
  const momentLabel =
    stamps[stepIndex]?.label?.trim() ||
    cellAt(stamps, stepIndex, typeIndex)?.label?.trim() ||
    `Moment ${padIndex(stepIndex)}`;

  const xProgress =
    stamps.length <= 1 ? 0 : Math.max(0, Math.min(1, stepIndex / (stamps.length - 1)));
  const yProgress =
    typeCount <= 1 ? 0 : Math.max(0, Math.min(1, typeIndex / (typeCount - 1)));

  useEffect(() => {
    const stack = xStackRef.current;
    if (!stack) return;
    const active = stack.querySelector<HTMLElement>(".ii1-process__x-cell.is-active");
    active?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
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
      if (filledOnType.length > 1) {
        e.preventDefault();
        onTogglePlay();
      }
    }
  }

  const boardStyle = {
    "--ii1-tm-x": String(xProgress),
    "--ii1-tm-y": String(yProgress),
    "--ii1-tm-cols": String(Math.max(1, stamps.length)),
    "--ii1-tm-rows": String(Math.max(1, typeCount)),
  } as CSSProperties;

  const showMap = stamps.length > 0 && typeCount > 0;
  const showY = hasTypes;

  return (
    <section
      className={`ii1-process ii1-process--tm ii1-process--${variant}${
        children ? " ii1-process--with-media" : ""
      }`}
      aria-label="Time Machine process matrix"
      tabIndex={0}
      onKeyDown={onBoardKeyDown}
      style={boardStyle}
    >
      <header className="ii1-process__head">
        <div className="ii1-process__head-lead">
          <p className="ii1-process__title">Time Machine</p>
          <p className="ii1-process__coord" aria-live="polite">
            <span className="ii1-process__coord-moment">
              M{padIndex(stepIndex)}
              <span className="ii1-process__coord-sep">·</span>
              {momentLabel}
            </span>
            <span className="ii1-process__coord-exp">
              E{padIndex(typeIndex)}
              <span className="ii1-process__coord-sep">·</span>
              {experienceLabel}
            </span>
          </p>
        </div>
        <div className="ii1-process__head-actions">
          {filledOnType.length > 1 ? (
            <button
              type="button"
              className="ii1-process__play"
              aria-pressed={playing}
              aria-label={playing ? "Pause moments" : "Play moments"}
              title={playing ? "Pause" : "Play"}
              onClick={onTogglePlay}
            >
              {playing ? "Pause" : "Play"}
            </button>
          ) : null}
          <p className="ii1-process__hint">
            {filledOnType.length > 1
              ? playing
                ? `Playing ${experienceLabel}`
                : "Scrub moments · switch experiences"
              : hasTypes && typeCount > 1
                ? "Switch experience tracks"
                : "Scrub the timeline"}
          </p>
        </div>
      </header>

      <div className="ii1-process__proximity">
        <div className="ii1-process__viewport">
          {showY ? (
            <aside className="ii1-process__y" aria-label="Experience tracks">
              <div className="ii1-process__y-rail">
                <button
                  type="button"
                  className="ii1-process__rail-btn"
                  aria-label="Previous experience"
                  disabled={typeIndex <= 0 || typeCount < 2}
                  onClick={() => onNudgeType(-1)}
                >
                  <Chevron dir="up" />
                </button>
                <div className="ii1-process__y-scrub">
                  <span className="ii1-process__scrub-fill ii1-process__scrub-fill--y" />
                  <input
                    type="range"
                    className="ii1-process__y-range"
                    min={0}
                    max={Math.max(0, typeCount - 1)}
                    step={1}
                    value={typeIndex}
                    aria-label="Scrub experience tracks"
                    aria-valuetext={experienceLabel}
                    disabled={typeCount < 2}
                    onChange={(e) => onSelectType(Number(e.target.value))}
                  />
                </div>
                <button
                  type="button"
                  className="ii1-process__rail-btn"
                  aria-label="Next experience"
                  disabled={typeIndex >= typeCount - 1 || typeCount < 2}
                  onClick={() => onNudgeType(1)}
                >
                  <Chevron dir="down" />
                </button>
              </div>
              {canAddProcess && onAddType ? (
                <button
                  type="button"
                  className="ii1-process__axis-add ii1-process__axis-add--y"
                  onClick={onAddType}
                  disabled={continuingProcess || typeCount >= II1_PROCESS_MAX_TYPES}
                  aria-label="Add experience track"
                  title={
                    typeCount >= II1_PROCESS_MAX_TYPES
                      ? `Max ${II1_PROCESS_MAX_TYPES} experiences`
                      : "Add experience (Y)"
                  }
                >
                  <span aria-hidden>+</span>
                </button>
              ) : null}
              {typeCount > 1 || canAddProcess ? (
                <div className="ii1-process__y-stack" role="list">
                  {Array.from({ length: Math.max(1, typeCount) }, (_, i) => {
                    const on = i === typeIndex;
                    const cell = cellAt(stamps, stepIndex, i);
                    const label = processTypeLabel(stamps, i);
                    return (
                      <button
                        key={`type-${i}`}
                        type="button"
                        role="listitem"
                        className={`ii1-process__y-cell${on ? " is-active" : ""}${
                          cell ? "" : " is-empty"
                        }`}
                        onClick={() => onSelectType(i)}
                        aria-label={`Experience ${label}`}
                        aria-current={on ? "true" : undefined}
                        title={label}
                      >
                        <CellMedia
                          url={cell?.url}
                          mediaKind={cell?.mediaKind}
                          emptyLabel={padIndex(i)}
                        />
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </aside>
          ) : null}

          {children ? <div className="ii1-process__media">{children}</div> : null}
        </div>

        <div className="ii1-process__nav">
          <div className="ii1-process__x-rail">
            <button
              type="button"
              className="ii1-process__rail-btn"
              aria-label="Previous moment"
              disabled={nextFilledStepOnType(stamps, typeIndex, stepIndex, -1, false) == null}
              onClick={() => onNudgeStep(-1)}
            >
              <Chevron dir="left" />
            </button>
            <div className="ii1-process__x-scrub">
              <span className="ii1-process__scrub-fill ii1-process__scrub-fill--x" />
              <input
                type="range"
                className="ii1-process__x-range"
                min={0}
                max={Math.max(0, stamps.length - 1)}
                value={stepIndex}
                aria-label="Scrub moment timeline"
                aria-valuetext={momentLabel}
                onChange={(e) => onSelectStep(Number(e.target.value))}
              />
            </div>
            <button
              type="button"
              className="ii1-process__rail-btn"
              aria-label="Next moment"
              disabled={nextFilledStepOnType(stamps, typeIndex, stepIndex, 1, false) == null}
              onClick={() => onNudgeStep(1)}
            >
              <Chevron dir="right" />
            </button>
            {canAddProcess && onAddStep ? (
              <button
                type="button"
                className="ii1-process__axis-add ii1-process__axis-add--x"
                onClick={onAddStep}
                disabled={continuingProcess || stamps.length >= II1_PROCESS_MAX_STEPS}
                aria-label="Add moment"
                title={
                  stamps.length >= II1_PROCESS_MAX_STEPS
                    ? `Max ${II1_PROCESS_MAX_STEPS} moments`
                    : `Add moment on ${experienceLabel}`
                }
              >
                <span aria-hidden>+</span>
              </button>
            ) : null}
          </div>

          {showMap ? (
            <div
              className="ii1-process__map"
              role="grid"
              aria-label="Moment by experience map"
              aria-rowcount={typeCount}
              aria-colcount={stamps.length}
            >
              <div className="ii1-process__map-axis ii1-process__map-axis--y" aria-hidden>
                Exp
              </div>
              <div className="ii1-process__map-grid">
                {Array.from({ length: typeCount }, (_, t) => (
                  <div key={`map-row-${t}`} className="ii1-process__map-row" role="row">
                    {stamps.map((s, si) => {
                      const cell = cellAt(stamps, si, t);
                      const on = si === stepIndex && t === typeIndex;
                      const onRow = t === typeIndex;
                      const onCol = si === stepIndex;
                      return (
                        <button
                          key={`${s.id}-t${t}`}
                          type="button"
                          role="gridcell"
                          className={[
                            "ii1-process__map-cell",
                            on ? "is-active" : "",
                            cell ? "is-filled" : "is-empty",
                            onRow ? "is-row" : "",
                            onCol ? "is-col" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          aria-label={`${padIndex(si)} ${processTypeLabel(stamps, t)}${
                            cell ? "" : " empty"
                          }`}
                          aria-current={on ? "true" : undefined}
                          onClick={() => {
                            if (onSelectCell) onSelectCell(si, t);
                            else {
                              onSelectType(t);
                              onSelectStep(si);
                            }
                          }}
                        >
                          {cell?.url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={cell.url} alt="" />
                          ) : (
                            <span />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
                <span
                  className="ii1-process__map-crosshair"
                  aria-hidden
                  style={
                    {
                      "--ii1-tm-col": String(stepIndex),
                      "--ii1-tm-row": String(typeIndex),
                    } as CSSProperties
                  }
                />
              </div>
              <div className="ii1-process__map-axis ii1-process__map-axis--x" aria-hidden>
                Moments
              </div>
            </div>
          ) : null}

          <div className="ii1-process__x">
            <div
              ref={xStackRef}
              className="ii1-process__x-stack"
              role="list"
              aria-label="Moment timeline"
            >
              {stamps.map((s, i) => {
                const on = i === stepIndex;
                const cell = cellAt(stamps, i, typeIndex);
                const thumb = cell ?? s.face;
                return (
                  <div key={s.id} className="ii1-process__x-item" role="listitem">
                    {i > 0 ? <span className="ii1-process__x-link" aria-hidden /> : null}
                    <button
                      type="button"
                      className={`ii1-process__x-cell${on ? " is-active" : ""}${
                        cell ? "" : " is-empty"
                      }`}
                      onClick={() => onSelectStep(i)}
                      aria-label={`${padIndex(i)} ${s.label ?? thumb.label ?? "moment"}`}
                      aria-current={on ? "true" : undefined}
                    >
                      <CellMedia
                        url={thumb.url}
                        mediaKind={thumb.mediaKind}
                        emptyLabel={padIndex(i)}
                      />
                      <span className="ii1-process__x-index" aria-hidden>
                        {padIndex(i)}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
