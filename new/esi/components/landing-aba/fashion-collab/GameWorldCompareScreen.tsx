"use client";

import { FloatingIsle2DScene } from "@/components/landing-aba/fashion-collab/FloatingIsle2DScene";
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

function versionAt(scrub: number) {
  return Math.round(40 + scrub * 40);
}

function resolvePhase(scrub: number, compare: number): Phase {
  if (compare > 0.12) return "compare";
  if (scrub > 0.88) return "v80";
  if (scrub > 0.06) return "scrub";
  return "v40";
}

/**
 * Full-bleed game worlds inside the violet laptop screen.
 * HUD floats on top; violet wash merges worlds into the lid aesthetic.
 */
export function GameWorldCompareScreen({
  screenOn,
  scrub,
  compare,
  options,
  zoom = 0,
}: Props) {
  const on = clamp01(screenOn);
  const s = clamp01(scrub);
  const cmp = clamp01(compare);
  const opt = clamp01(options);
  const z = clamp01(zoom);
  const phase = resolvePhase(s, cmp);
  const ver = versionAt(s);
  const splitWipe = 18 + cmp * 64;

  return (
    <div
      className={`esi-neo-screen esi-neo-screen--filled esi-neo-screen--phase-${phase}${z > 0.25 ? " is-zoomed" : ""}`}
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
      {/* Game worlds — fill the entire display */}
      <div className="esi-neo-fill__stage">
        <div className="esi-neo-fill__view esi-neo-fill__view--single">
          <div className="esi-neo-fill__world esi-neo-fill__world--v40">
            <FloatingIsle2DScene variant="v40" />
            <span className="esi-neo-fill__scanlines" />
          </div>
          <div className="esi-neo-fill__world esi-neo-fill__world--v80">
            <FloatingIsle2DScene variant="v80" />
          </div>
          <div className="esi-neo-fill__violet-wash" />
          {phase === "scrub" ? (
            <div className="esi-neo-fill__scrub-fx" aria-hidden>
              <span /><span /><span />
            </div>
          ) : null}
        </div>

        <div className="esi-neo-fill__view esi-neo-fill__view--split">
          <div className="esi-neo-fill__pane">
            <FloatingIsle2DScene variant="v40" />
            <span className="esi-neo-fill__scanlines" />
            <div className="esi-neo-fill__violet-wash esi-neo-fill__violet-wash--pane" />
          </div>
          <div className="esi-neo-fill__pane esi-neo-fill__pane--new">
            <FloatingIsle2DScene variant="v80" />
            <div className="esi-neo-fill__violet-wash esi-neo-fill__violet-wash--pane esi-neo-fill__violet-wash--light" />
          </div>
          <div className="esi-neo-fill__split-wipe" />
        </div>
      </div>

      {/* Minimal HUD — does not steal screen space */}
      <div className="esi-neo-fill__hud">
        <div className="esi-neo-fill__hud-top">
          <span className="esi-neo-fill__pill esi-neo-fill__pill--ver">
            {phase === "compare" ? "v40 · v80" : phase === "scrub" ? `v${ver}` : phase === "v80" ? "v80" : "v40"}
          </span>
          <span className="esi-neo-fill__pill">Sky Harbor</span>
        </div>

        {phase === "scrub" ? (
          <div className="esi-neo-fill__hud-mid">
            <span className="esi-neo-fill__ff">fast forward → v80</span>
          </div>
        ) : null}

        <div className="esi-neo-fill__hud-rail" aria-hidden>
          <span className="esi-neo-fill__hud-rail-fill" />
          <span className="esi-neo-fill__hud-rail-head" />
        </div>

        <div className="esi-neo-fill__hud-bottom">
          <span className={`esi-neo-fill__tag${phase === "v40" ? " is-on" : ""}`}>v40</span>
          <span className={`esi-neo-fill__tag${phase === "scrub" ? " is-on" : ""}`}>···</span>
          <span className={`esi-neo-fill__tag${phase === "v80" || phase === "compare" ? " is-on" : ""}`}>v80</span>
        </div>

        <div className="esi-neo-fill__hud-compare">
          <p className="esi-neo-fill__compare-label">Compare options</p>
          <div className="esi-neo-fill__compare-btns">
            <span>Keep v40</span>
            <span className="is-merge">Merge</span>
            <span>Ship v80</span>
          </div>
        </div>
      </div>
    </div>
  );
}

