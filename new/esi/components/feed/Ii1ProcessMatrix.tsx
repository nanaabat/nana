"use client";

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import {
  II1_PROCESS_MAX_STEPS,
  II1_PROCESS_MAX_TYPES,
  cellAt,
  filledStepIndicesOnType,
  processTypeCount,
  processTypeLabel,
  type Ii1ProcessStamp,
} from "@/lib/morpho/post-formats";

function padIndex(i: number): string {
  return String(i + 1).padStart(2, "0");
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
};

/**
 * Quiet XY process navigator: media first, filmstrip for moments (X),
 * slim experience chips (Y). Play is opt-in only.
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
  const showY = hasTypes;
  const showXBar = stamps.length > 1 || canAddProcess;
  const canPlay = filledOnType.length > 1;
  /** Dots when a long strip would dominate the post. */
  const useDots = stamps.length > 12;

  useEffect(() => {
    const stack = xStackRef.current;
    if (!stack) return;
    const active = stack.querySelector<HTMLElement>(
      ".ii1-process__x-cell.is-active, .ii1-process__dot.is-active"
    );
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
      if (canPlay) {
        e.preventDefault();
        onTogglePlay();
      }
    }
  }

  return (
    <section
      className={`ii1-process ii1-process--quiet ii1-process--${variant}${
        children ? " ii1-process--with-media" : ""
      }`}
      aria-label="Process navigator"
      tabIndex={0}
      onKeyDown={onBoardKeyDown}
    >
      <div className="ii1-process__viewport">
        {showY ? (
          <aside className="ii1-process__y" aria-label="Experiences">
            {typeCount > 1 ? (
              <div className="ii1-process__y-chips" role="list">
                {Array.from({ length: typeCount }, (_, i) => {
                  const on = i === typeIndex;
                  const cell = cellAt(stamps, stepIndex, i);
                  const label = processTypeLabel(stamps, i);
                  return (
                    <button
                      key={`type-${i}`}
                      type="button"
                      role="listitem"
                      className={`ii1-process__y-chip${on ? " is-active" : ""}${
                        cell ? "" : " is-empty"
                      }`}
                      onClick={() => {
                        if (onSelectCell) onSelectCell(stepIndex, i);
                        else onSelectType(i);
                      }}
                      aria-label={`Experience ${label}`}
                      aria-current={on ? "true" : undefined}
                      title={label}
                    >
                      <span className="ii1-process__y-chip-mark" aria-hidden />
                      <span className="ii1-process__y-chip-label">{label}</span>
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
                aria-label="Add experience"
                title={
                  typeCount >= II1_PROCESS_MAX_TYPES
                    ? `Max ${II1_PROCESS_MAX_TYPES} experiences`
                    : "Add experience"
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
          <p className="ii1-process__meta" aria-live="polite">
            <span>
              {stepIndex + 1}
              <span className="ii1-process__meta-sep">/</span>
              {stamps.length}
            </span>
            {typeCount > 1 ? (
              <span className="ii1-process__meta-exp" title={experienceLabel}>
                {experienceLabel}
              </span>
            ) : null}
            <span className="ii1-process__meta-label" title={momentLabel}>
              {momentLabel}
            </span>
          </p>

          <div className="ii1-process__x-row">
            {canPlay ? (
              <button
                type="button"
                className="ii1-process__play"
                aria-pressed={playing}
                aria-label={playing ? "Pause" : "Play moments"}
                title={playing ? "Pause" : "Play"}
                onClick={onTogglePlay}
              >
                <span aria-hidden>{playing ? "❚❚" : "▶"}</span>
              </button>
            ) : null}

            <div
              ref={xStackRef}
              className={`ii1-process__x-stack${useDots ? " ii1-process__x-stack--dots" : ""}`}
              role="list"
              aria-label="Moments"
            >
              {stamps.map((s, i) => {
                const on = i === stepIndex;
                const cell = cellAt(stamps, i, typeIndex);
                const thumb = cell ?? s.face;
                if (useDots) {
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="listitem"
                      className={`ii1-process__dot${on ? " is-active" : ""}${
                        cell ? "" : " is-empty"
                      }`}
                      onClick={() => onSelectStep(i)}
                      aria-label={`${padIndex(i)} ${s.label ?? thumb.label ?? "moment"}`}
                      aria-current={on ? "true" : undefined}
                      title={s.label ?? thumb.label ?? padIndex(i)}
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
                    onClick={() => onSelectStep(i)}
                    aria-label={`${padIndex(i)} ${s.label ?? thumb.label ?? "moment"}`}
                    aria-current={on ? "true" : undefined}
                  >
                    <CellMedia
                      url={thumb.url}
                      mediaKind={thumb.mediaKind}
                      emptyLabel={padIndex(i)}
                    />
                  </button>
                );
              })}
            </div>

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
        </div>
      ) : null}
    </section>
  );
}
