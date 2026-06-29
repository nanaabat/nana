"use client";

import { useCallback, useRef, type PointerEvent } from "react";
import { getStateTitle } from "@/lib/utils/state-display";
import type { StateWithFile } from "@/types/state";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

type TimeMachineScrubberProps = {
  states: StateWithFile[];
  index: number;
  onIndexChange: (index: number) => void;
};

export function TimeMachineScrubber({ states, index, onIndexChange }: TimeMachineScrubberProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const count = states.length;
  const progress = count <= 1 ? 0 : index / (count - 1);
  const currentIdx = states.findIndex((s) => s.current);

  const setFromClientX = useCallback(
    (clientX: number) => {
      const track = trackRef.current;
      if (!track || count === 0) return;
      const rect = track.getBoundingClientRect();
      const ratio = clamp01((clientX - rect.left) / rect.width);
      const next = Math.round(ratio * (count - 1));
      onIndexChange(next);
    },
    [count, onIndexChange]
  );

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    setFromClientX(e.clientX);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!(e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) return;
    setFromClientX(e.clientX);
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
  }

  if (count === 0) return null;

  return (
    <div className="esi-tm-scrub">
      <div className="esi-tm-scrub__labels">
        <span>v01</span>
        <span className="esi-tm-scrub__now">
          {index === currentIdx ? "NOW" : `v${String(index + 1).padStart(2, "0")}`}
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
        aria-valuetext={getStateTitle(states[index]!)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="esi-tm-scrub__rail" aria-hidden />
        <div className="esi-tm-scrub__fill" style={{ width: `${progress * 100}%` }} aria-hidden />
        {states.map((state, i) => {
          const left = count <= 1 ? 50 : (i / (count - 1)) * 100;
          const isActive = i === index;
          const isCurrent = state.current;
          return (
            <button
              key={state.id}
              type="button"
              className={`esi-tm-scrub__node${isActive ? " is-active" : ""}${isCurrent ? " is-current" : ""}`}
              style={{ left: `${left}%` }}
              onClick={(e) => {
                e.stopPropagation();
                onIndexChange(i);
              }}
              title={getStateTitle(state)}
            >
              <span className="esi-tm-scrub__node-core" aria-hidden />
            </button>
          );
        })}
        <div className="esi-tm-scrub__thumb" style={{ left: `${progress * 100}%` }} aria-hidden />
      </div>

      <p className="esi-tm-scrub__hint">Scrub the machine — the vault project updates in the viewport</p>
    </div>
  );
}
