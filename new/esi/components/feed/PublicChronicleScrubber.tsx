"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function isSealFrame(frame: PublicChronicleFrame): boolean {
  return Boolean(frame.isSealTip || frame.sealNote);
}

type Props = {
  frames: PublicChronicleFrame[];
  index: number;
  onIndexChange: (index: number) => void;
  /** Hide the instructional footer (vault desk uses icon chrome). */
  hideHint?: boolean;
  /** Play only (legacy). Prefer voyage for Time Machine. */
  playOnly?: boolean;
  /** Play + continuous time scrub (no ORIGIN/TIP chrome). */
  voyage?: boolean;
};

const PLAY_MS = 850;

export function PublicChronicleScrubber({
  frames,
  index,
  onIndexChange,
  hideHint = false,
  playOnly = false,
  voyage = false,
}: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [dragging, setDragging] = useState(false);
  const count = frames.length;
  const progress = count <= 1 ? 0 : index / (count - 1);
  const latestIdx = frames.findIndex((f) => f.isLatest);
  const canPlay = count > 1;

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

  useEffect(() => {
    if (!playing || !canPlay) return;
    const timer = window.setInterval(() => {
      onIndexChange(index >= count - 1 ? 0 : index + 1);
    }, PLAY_MS);
    return () => window.clearInterval(timer);
  }, [playing, canPlay, count, index, onIndexChange]);

  useEffect(() => {
    setPlaying(false);
  }, [frames.length]);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    setPlaying(false);
    setDragging(true);
    setFromClientX(e.clientX);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    setFromClientX(e.clientX);
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    setDragging(false);
    e.currentTarget.releasePointerCapture(e.pointerId);
  }

  if (count === 0) return null;

  const versionLabel = `v${String(index + 1).padStart(2, "0")}`;
  const tipLabel = latestIdx >= 0 && index === latestIdx ? "NOW" : versionLabel;

  const playButton = (
    <button
      type="button"
      className={`esi-tm-scrub__play${playing ? " is-playing" : ""}`}
      aria-label={playing ? "Pause timeline" : "Play timeline"}
      aria-pressed={playing}
      disabled={!canPlay}
      onClick={() => setPlaying((p) => !p)}
    >
      <span className="esi-tm-scrub__play-icon" aria-hidden>
        {playing ? (
          <svg viewBox="0 0 16 16" width="14" height="14">
            <rect x="3" y="2.5" width="3.5" height="11" rx="0.6" fill="currentColor" />
            <rect x="9.5" y="2.5" width="3.5" height="11" rx="0.6" fill="currentColor" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path d="M4.2 2.4v11.2L13.2 8 4.2 2.4z" fill="currentColor" />
          </svg>
        )}
      </span>
    </button>
  );

  if (playOnly) {
    return (
      <div className={`esi-tm-scrub esi-tm-scrub--play-only${playing ? " is-playing" : ""}`}>
        {playButton}
        {hideHint ? null : (
          <p className="esi-tm-scrub__hint sr-only">Play to step through this sheet</p>
        )}
      </div>
    );
  }

  if (voyage) {
    return (
      <div
        className={`esi-tm-scrub esi-tm-scrub--voyage${playing ? " is-playing" : ""}${dragging ? " is-dragging" : ""}`}
      >
        {playButton}
        <div
          ref={trackRef}
          className="esi-tm-scrub__voyage-track"
          role="slider"
          aria-label="Travel through time"
          aria-valuemin={0}
          aria-valuemax={count - 1}
          aria-valuenow={index}
          aria-valuetext={frames[index]?.label ?? tipLabel}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="esi-tm-scrub__voyage-rail" aria-hidden />
          <div
            className="esi-tm-scrub__voyage-trail"
            style={{ width: `${progress * 100}%` }}
            aria-hidden
          />
          <div className="esi-tm-scrub__voyage-marks" aria-hidden>
            {frames.map((frame, i) => {
              const left = count <= 1 ? 50 : (i / (count - 1)) * 100;
              const seal = isSealFrame(frame);
              return (
                <span
                  key={frame.stateId}
                  className={`esi-tm-scrub__voyage-mark${seal ? " is-seal" : ""}${i === index ? " is-active" : ""}`}
                  style={{ left: `${left}%` }}
                />
              );
            })}
          </div>
          <div
            className="esi-tm-scrub__voyage-needle"
            style={{ left: `${progress * 100}%` }}
            aria-hidden
          >
            <span className="esi-tm-scrub__voyage-needle-core" />
            <span className="esi-tm-scrub__voyage-needle-label">{tipLabel}</span>
          </div>
        </div>
        {hideHint ? null : (
          <p className="esi-tm-scrub__hint sr-only">Drag to travel through time</p>
        )}
      </div>
    );
  }

  return (
    <div className={`esi-tm-scrub esi-tm-scrub--chrono${playing ? " is-playing" : ""}`}>
      <div className="esi-tm-scrub__labels">
        <span>ORIGIN</span>
        <span className="esi-tm-scrub__now">
          {index === latestIdx ? "LIVE TIP" : versionLabel}
        </span>
        <span>TIP</span>
      </div>

      <div className="esi-tm-scrub__row">
        {playButton}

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
          <div className="esi-tm-scrub__ticks" aria-hidden>
            {Array.from({ length: Math.min(count, 48) }, (_, i) => {
              const left = count <= 1 ? 50 : (i / (Math.min(count, 48) - 1 || 1)) * 100;
              return <span key={i} className="esi-tm-scrub__tick" style={{ left: `${left}%` }} />;
            })}
          </div>
          <div className="esi-tm-scrub__rail" aria-hidden />
          <div className="esi-tm-scrub__fill" style={{ width: `${progress * 100}%` }} aria-hidden />
          {frames.map((frame, i) => {
            const left = count <= 1 ? 50 : (i / (count - 1)) * 100;
            const seal = isSealFrame(frame);
            return (
              <button
                key={frame.stateId}
                type="button"
                className={`esi-tm-scrub__node${i === index ? " is-active" : ""}${frame.isLatest ? " is-current" : ""}${seal ? " is-seal" : ""}`}
                style={{ left: `${left}%` }}
                onClick={(e) => {
                  e.stopPropagation();
                  setPlaying(false);
                  onIndexChange(i);
                }}
                title={seal ? `Seal · ${frame.label}` : frame.label}
              >
                <span className="esi-tm-scrub__node-core" aria-hidden />
              </button>
            );
          })}
          <div className="esi-tm-scrub__thumb" style={{ left: `${progress * 100}%` }} aria-hidden />
        </div>
      </div>

      {hideHint ? null : (
        <p className="esi-tm-scrub__hint sr-only">Scrub to update the viewport</p>
      )}
    </div>
  );
}
