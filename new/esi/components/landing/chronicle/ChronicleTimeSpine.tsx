"use client";

import { CHRONICLE_BEATS, beatAtProgress, type ChronicleBeat } from "@/lib/landing/chronicle-timeline";
import type { PointerEvent, RefObject } from "react";

type Props = {
  progress: number;
  active: ChronicleBeat;
  spread: number;
  scrubRef: RefObject<HTMLDivElement | null>;
  onSelectBeat: (beat: ChronicleBeat) => void;
  onPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (e: PointerEvent<HTMLDivElement>) => void;
};

export function ChronicleTimeSpine({
  progress,
  active,
  spread,
  scrubRef,
  onSelectBeat,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: Props) {
  const thumbLeft = `${progress * 100}%`;
  const current = beatAtProgress(progress);

  return (
    <div className="esi-chronicle-tm__time" aria-label="Design timeline">
      <div className="esi-chronicle-tm__time-head">
        <span className="esi-chronicle-tm__time-date">{active.date}</span>
        <span className="esi-chronicle-tm__time-ver">v{String(active.version).padStart(2, "0")}</span>
      </div>

      <div
        ref={spread >= 0.55 ? scrubRef : null}
        className="esi-chronicle-tm__time-hit"
        role="slider"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        aria-valuetext={`${active.date}, version ${active.version}`}
        onPointerDown={(e) => {
          if (e.pointerType === "touch") e.preventDefault();
          onPointerDown(e);
        }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="esi-chronicle-tm__time-rail" />
        <div className="esi-chronicle-tm__time-fill" style={{ width: thumbLeft }} />
        <div className="esi-chronicle-tm__time-thumb" style={{ left: thumbLeft }} />

        <div className="esi-chronicle-tm__time-ticks" aria-hidden>
          {CHRONICLE_BEATS.map((beat) => (
            <button
              key={beat.id}
              type="button"
              className={`esi-chronicle-tm__time-tick${current.id === beat.id ? " is-active" : ""}`}
              style={{ left: `${beat.t * 100}%` }}
              onClick={() => onSelectBeat(beat)}
              tabIndex={-1}
              aria-hidden
            />
          ))}
        </div>
      </div>
    </div>
  );
}
