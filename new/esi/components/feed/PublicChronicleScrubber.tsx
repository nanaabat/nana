"use client";

import { useCallback, useRef, type PointerEvent } from "react";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

type Props = {
  frames: PublicChronicleFrame[];
  index: number;
  onIndexChange: (index: number) => void;
  /** Hide the instructional footer (vault desk uses icon chrome). */
  hideHint?: boolean;
};

export function PublicChronicleScrubber({ frames, index, onIndexChange, hideHint = false }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const count = frames.length;
  const progress = count <= 1 ? 0 : index / (count - 1);
  const latestIdx = frames.findIndex((f) => f.isLatest);

  const setFromClientX = useCallback(
    (clientX: number) => {
      const track = trackRef.current;
      if (!track || count === 0) return;
      const rect = track.getBoundingClientRect();
      const ratio = clamp01((clientX - rect.left) / rect.width);
      onIndexChange(Math.round(ratio * (count - 1)));
    },
    [count, onIndexChange],
  );

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    setFromClientX(e.clientX);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    setFromClientX(e.clientX);
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.releasePointerCapture(e.pointerId);
  }

  if (count === 0) return null;

  const versionLabel = `v${String(index + 1).padStart(2, "0")}`;

  return (
    <div className="esi-tm-scrub">
      <div className="esi-tm-scrub__labels">
        <span>v01</span>
        <span className="esi-tm-scrub__now">
          {index === latestIdx ? "NOW" : versionLabel}
        </span>
        <span>v{String(count).padStart(2, "0")}</span>
      </div>

      <div
        ref={trackRef}
        className="esi-tm-scrub__track"
        role="slider"
        aria-label="Scrub Chronicle"
        aria-valuemin={0}
        aria-valuemax={count - 1}
        aria-valuenow={index}
        aria-valuetext={frames[index]?.label ?? ""}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="esi-tm-scrub__rail" aria-hidden />
        <div className="esi-tm-scrub__fill" style={{ width: `${progress * 100}%` }} aria-hidden />
        {frames.map((frame, i) => {
          const left = count <= 1 ? 50 : (i / (count - 1)) * 100;
          return (
            <button
              key={frame.stateId}
              type="button"
              className={`esi-tm-scrub__node${i === index ? " is-active" : ""}${frame.isLatest ? " is-current" : ""}`}
              style={{ left: `${left}%` }}
              onClick={(e) => {
                e.stopPropagation();
                onIndexChange(i);
              }}
              title={frame.label}
            >
              <span className="esi-tm-scrub__node-core" aria-hidden />
            </button>
          );
        })}
        <div className="esi-tm-scrub__thumb" style={{ left: `${progress * 100}%` }} aria-hidden />
      </div>

      {hideHint ? null : (
        <p className="esi-tm-scrub__hint">Scrub the machine the vault project updates in the viewport</p>
      )}
    </div>
  );
}
