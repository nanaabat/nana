"use client";

import { getGameWorldMedia } from "@/lib/product/game-world-media";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";
import type { CSSProperties } from "react";

type Props = {
  screenOn: number;
  scrub: number;
  compare: number;
  options: number;
  zoom?: number;
};

type Phase = "v40" | "scrub" | "v80" | "compare";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function resolvePhase(scrub: number, compare: number): Phase {
  if (compare > 0.12) return "compare";
  if (scrub > 0.88) return "v80";
  if (scrub > 0.06) return "scrub";
  return "v40";
}

/** Map scrub 0..1 onto progression beat index + local blend. */
function beatAt(scrub: number, beatCount: number) {
  const s = clamp01(scrub);
  const max = beatCount - 1;
  const f = s * max;
  const i = Math.min(max, Math.floor(f));
  const t = f - i;
  return { i, t, next: Math.min(max, i + 1) };
}

/**
 * Same camera shot evolving: storyboard → CAD → scene → improved → final.
 * Original neo timing (scrub → CSS split wipe → options) preserved.
 * Light theme uses purple-vibe laptop-screen assets; dark keeps golden set.
 */
export function GameWorldCompareScreen({
  screenOn,
  scrub,
  compare,
  options,
  zoom = 0,
}: Props) {
  const theme = useEsiTheme();
  const media = getGameWorldMedia(theme);
  const beats = media.progression;
  const warmLabel = media.finals[0].stage;

  const on = clamp01(screenOn);
  const s = clamp01(scrub);
  const cmp = clamp01(compare);
  const opt = clamp01(options);
  const z = clamp01(zoom);
  const phase = resolvePhase(s, cmp);
  const splitWipe = 18 + cmp * 64;

  const { i, t, next } = beatAt(phase === "v40" ? 0 : phase === "v80" ? 1 : s, beats.length);
  const beat = beats[i];
  const beatNext = beats[next];
  const verLabel =
    phase === "compare"
      ? `${media.finals[0].label} · ${media.finals[1].label}`
      : t > 0.55 && next !== i
        ? beatNext.label
        : beat.label;
  const stageLabel =
    phase === "compare"
      ? "Two finals"
      : t > 0.55 && next !== i
        ? beatNext.stage
        : beat.stage;

  return (
    <div
      className={`esi-neo-screen esi-neo-screen--filled esi-neo-screen--media esi-neo-screen--phase-${phase}${theme === "light" ? " esi-neo-screen--light" : ""}${z > 0.25 ? " is-zoomed" : ""}`}
      style={
        {
          "--neo-screen": on,
          "--neo-scrub": s,
          "--neo-compare": cmp,
          "--neo-options": opt,
          "--neo-zoom": z,
          "--neo-wipe": splitWipe,
        } as CSSProperties
      }
      aria-hidden
    >
      <div className="esi-neo-fill__stage">
        {/* Same-shot progression crossfade */}
        <div className="esi-neo-fill__view esi-neo-fill__view--single">
          {beats.map((b, idx) => {
            let opacity = 0;
            if (phase === "v40") opacity = idx === 0 ? 1 : 0;
            else if (phase === "v80") opacity = idx === beats.length - 1 ? 1 : 0;
            else if (idx === i) opacity = 1 - t;
            else if (idx === next) opacity = t;
            return (
              <img
                key={b.id}
                className="esi-neo-fill__media esi-neo-fill__media--3d"
                src={b.src}
                alt=""
                draggable={false}
                loading="eager"
                decoding="async"
                style={{ opacity, zIndex: opacity > 0.01 ? 1 : 0 }}
              />
            );
          })}
          <div className="esi-neo-fill__violet-wash" />
          {phase === "scrub" ? (
            <div className="esi-neo-fill__scrub-fx" aria-hidden>
              <span /><span /><span />
            </div>
          ) : null}
        </div>

        {/* Split: two polished finals of the SAME shot */}
        <div className="esi-neo-fill__view esi-neo-fill__view--split">
          <div className="esi-neo-fill__pane">
            <img
              className="esi-neo-fill__media esi-neo-fill__media--3d"
              src={media.finals[0].src}
              alt=""
              draggable={false}
            />
            <span className="esi-neo-fill__pane-tag">{warmLabel}</span>
            <div className="esi-neo-fill__violet-wash esi-neo-fill__violet-wash--pane" />
          </div>
          <div className="esi-neo-fill__pane esi-neo-fill__pane--new">
            <img
              className="esi-neo-fill__media esi-neo-fill__media--3d"
              src={media.finals[1].src}
              alt=""
              draggable={false}
            />
            <span className="esi-neo-fill__pane-tag esi-neo-fill__pane-tag--right">Snow</span>
            <div className="esi-neo-fill__violet-wash esi-neo-fill__violet-wash--pane esi-neo-fill__violet-wash--light" />
          </div>
          <div className="esi-neo-fill__split-wipe" />
        </div>
      </div>

      <div className="esi-neo-fill__hud">
        <div className="esi-neo-fill__hud-top">
          <span className="esi-neo-fill__pill esi-neo-fill__pill--ver">{verLabel}</span>
          <span className="esi-neo-fill__pill">{stageLabel}</span>
        </div>

        {phase === "scrub" ? (
          <div className="esi-neo-fill__hud-mid">
            <span className="esi-neo-fill__ff">
              storyboard → CAD → scene → polish
            </span>
          </div>
        ) : null}

        <div className="esi-neo-fill__hud-rail" aria-hidden>
          <span className="esi-neo-fill__hud-rail-fill" />
          <span className="esi-neo-fill__hud-rail-head" />
        </div>

        <div className="esi-neo-fill__hud-bottom">
          {phase === "compare" ? (
            <>
              <span className="esi-neo-fill__tag is-on">
                {theme === "light" ? "purple" : "golden"}
              </span>
              <span className="esi-neo-fill__tag">···</span>
              <span className="esi-neo-fill__tag is-on">snow</span>
            </>
          ) : (
            <>
              <span className={`esi-neo-fill__tag${i === 0 ? " is-on" : ""}`}>board</span>
              <span className={`esi-neo-fill__tag${i === 1 ? " is-on" : ""}`}>CAD</span>
              <span className={`esi-neo-fill__tag${i === 2 ? " is-on" : ""}`}>scene</span>
              <span className={`esi-neo-fill__tag${i >= 3 ? " is-on" : ""}`}>final</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
