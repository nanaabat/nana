"use client";

import { ChronicleSpindleStory } from "@/components/landing-aba/chronicle/ChronicleSpindleStory";
import { ChronicleTimeSpine } from "@/components/landing-aba/chronicle/ChronicleTimeSpine";
import { RelationGlyph } from "@/components/landing-aba/chronicle/RelationGlyph";
import { CHRONICLE_BEATS, CHRONICLE_RELATION_LABELS, beatAtProgress, type ChronicleBeat } from "@/lib/landing/chronicle-timeline";
import type { CSSProperties, PointerEvent, RefObject } from "react";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

type Props = {
  progress: number;
  spread: number;
  pillars?: boolean;
  onSelectBeat: (beat: ChronicleBeat) => void;
  scrubRef: RefObject<HTMLDivElement | null>;
  onScrubPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
  onScrubPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
  onScrubPointerUp: (e: PointerEvent<HTMLDivElement>) => void;
};

export function ChronicleTimeMachineStage({
  progress,
  spread,
  pillars = true,
  onSelectBeat,
  scrubRef,
  onScrubPointerDown,
  onScrubPointerMove,
  onScrubPointerUp,
}: Props) {
  const active = beatAtProgress(progress);
  const lit = (t: number) => Math.max(0, 1 - Math.abs(t - progress) * 9);

  return (
    <div
      className="esi-chronicle-tm"
      data-relation={active.relation}
      style={{ "--tm-progress": progress, "--chronicle-spread": spread } as CSSProperties}
    >
      <div className={`esi-chronicle-tm__field${spread > 0.92 ? " is-expanded" : ""}`}>
        {pillars ? (
        <div className="esi-chronicle-tm__pillars" aria-hidden>
          {CHRONICLE_BEATS.map((beat) => {
            const rise = clamp01((progress - beat.t + 0.14) * 5.5);
            const pillarLit = lit(beat.t);
            const isActive = active.id === beat.id;
            return (
              <div
                key={beat.id}
                className={`esi-chronicle-tm__pillar${isActive ? " is-active" : ""}${rise > 0.08 ? " is-risen" : ""}`}
                style={
                  {
                    "--beat-t": beat.t,
                    "--pillar-rise": rise,
                    "--pillar-lit": pillarLit,
                    left: `${beat.t * 100}%`,
                  } as CSSProperties
                }
              />
            );
          })}
        </div>
        ) : null}

        <div className="esi-chronicle-tm__visual">
          <div className="esi-chronicle-tm__spindle-wrap">
            <ChronicleSpindleStory progress={progress} active={active} onSelectBeat={onSelectBeat} />
          </div>

          <ChronicleTimeSpine
            progress={progress}
            active={active}
            spread={spread}
            scrubRef={scrubRef}
            onSelectBeat={onSelectBeat}
            onPointerDown={onScrubPointerDown}
            onPointerMove={onScrubPointerMove}
            onPointerUp={onScrubPointerUp}
          />

          <div className="esi-chronicle-tm__stamp" aria-live="polite">
            <span className={`esi-chronicle-tm__stamp-glyph esi-chronicle-tm__stamp-glyph--${active.relation}`}>
              <RelationGlyph relation={active.relation} size={28} />
            </span>
            <span className="esi-chronicle-tm__stamp-date">{active.date}</span>
            <span className="esi-chronicle-tm__stamp-sr">{CHRONICLE_RELATION_LABELS[active.relation]}</span>
          </div>
        </div>

        <div className="esi-chronicle-tm__mobile-beats" aria-label="Jump to version">
          {CHRONICLE_BEATS.map((beat) => (
            <button
              key={beat.id}
              type="button"
              className={`esi-chronicle-tm__mobile-beat${active.id === beat.id ? " is-active" : ""}`}
              onClick={() => onSelectBeat(beat)}
            >
              v{String(beat.version).padStart(2, "0")}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
