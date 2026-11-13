"use client";

import { ChronicleTimeMachineStage } from "@/components/landing-aba/chronicle/ChronicleTimeMachineStage";
import { landing } from "@/components/landing-aba/landing-content";
import { beatAtProgress, CHRONICLE_BEATS, type ChronicleBeat } from "@/lib/landing/chronicle-timeline";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function scrollTopForProgress(track: HTMLElement, progress: number) {
  const rect = track.getBoundingClientRect();
  const scrollable = track.offsetHeight - window.innerHeight;
  if (scrollable <= 0) return window.scrollY + rect.top;
  return window.scrollY + rect.top + progress * scrollable;
}

export function LandingTimeMachineDemo({ pillars = true }: { pillars?: boolean }) {
  const scrollTrackRef = useRef<HTMLDivElement>(null);
  const scrubTrackRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0.04);
  const [spread, setSpread] = useState(0);
  const draggingRef = useRef(false);

  const updateFromScroll = useCallback(() => {
    const track = scrollTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const scrollable = track.offsetHeight - window.innerHeight;
    if (scrollable <= 8) {
      setSpread(1);
      return;
    }
    const sectionP = clamp01(-rect.top / scrollable);
    const rawSpread = clamp01(sectionP / 0.45);
    const easedSpread = rawSpread * rawSpread * (3 - 2 * rawSpread);
    setSpread(easedSpread);
    if (draggingRef.current) return;
    const timelineP = clamp01((sectionP - 0.06) / 0.94);
    setProgress(timelineP);
  }, []);

  const jumpToProgress = useCallback((next: number, smooth = true) => {
    const track = scrollTrackRef.current;
    const p = clamp01(next);
    setProgress(p);
    if (!track) return;
    window.scrollTo({ top: scrollTopForProgress(track, p), behavior: smooth ? "smooth" : "instant" });
  }, []);

  const jumpToBeat = useCallback(
    (beat: ChronicleBeat) => {
      jumpToProgress(beat.t);
    },
    [jumpToProgress],
  );

  const setFromClientX = useCallback((clientX: number) => {
    const track = scrubTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    setProgress(clamp01((clientX - rect.left) / rect.width));
  }, []);

  useEffect(() => {
    updateFromScroll();
    window.addEventListener("scroll", updateFromScroll, { passive: true });
    window.addEventListener("resize", updateFromScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateFromScroll);
      window.removeEventListener("resize", updateFromScroll);
    };
  }, [updateFromScroll]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    setFromClientX(e.clientX);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (e.pointerType === "touch") e.preventDefault();
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    setFromClientX(e.clientX);
  };

  const onPointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    jumpToProgress(beatAtProgress(progress).t, false);
  };

  const thumbLeft = `${progress * 100}%`;

  return (
    <div
      ref={scrollTrackRef}
      className="esi-chronicle-demo-track"
      style={{ "--esi-chronicle-spread": spread } as CSSProperties}
    >
      <div className="esi-chronicle-demo-sticky">
        <div className="esi-chronicle-demo" aria-label={landing.timeMachineDemo.scrubLabel}>
          <ChronicleTimeMachineStage
            progress={progress}
            spread={spread}
            pillars={pillars}
            onSelectBeat={jumpToBeat}
            scrubRef={scrubTrackRef}
            onScrubPointerDown={onPointerDown}
            onScrubPointerMove={onPointerMove}
            onScrubPointerUp={onPointerUp}
          />

          <div className="esi-chronicle-demo__scrub esi-chronicle-demo__scrub--external" role="presentation" hidden={spread >= 0.55}>
            <div
              ref={spread < 0.55 ? scrubTrackRef : null}
              className="esi-chronicle-demo__scrub-hit"
              role="slider"
              aria-label={landing.timeMachineDemo.scrubLabel}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              <div className="esi-chronicle-demo__scrub-rail" />
              <div className="esi-chronicle-demo__scrub-fill" style={{ width: thumbLeft }} />
              <div className="esi-chronicle-demo__scrub-thumb" style={{ left: thumbLeft }} />
            </div>

            <div className="esi-chronicle-demo__scrub-glyphs" aria-hidden>
              {CHRONICLE_BEATS.filter((b) => b.relation !== "continue").map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={`esi-chronicle-demo__scrub-dot${beatAtProgress(progress).id === b.id ? " is-active" : ""}`}
                  style={{ left: `${b.t * 100}%` }}
                  onClick={() => jumpToBeat(b)}
                  tabIndex={-1}
                  aria-hidden
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
