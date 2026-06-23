"use client";

import { useId } from "react";
import { ScrollStorySpindle } from "@/components/landing/scroll-story/ScrollStorySpindle";
import { useScrollStoryMotion } from "@/components/landing/scroll-story/scroll-story-motion";
import {
  CAD_SKETCH_ORIGIN,
  CAR_BODY_D,
  CAR_BODY_ROOF_D,
  CAR_GLASS_D,
  CAR_BASELINE_D,
  CAR_CONSTRUCTION_D,
  CAR_FRONT_WHEEL,
  CAR_REAR_WHEEL,
  CAR_SIDE_WHEEL_RX,
  CAR_SIDE_WHEEL_RY,
} from "@/lib/landing/car-side-profile";
import { DimensionBridge } from "@/components/landing/scroll-story/DimensionBridge";
import { Model3DBeat } from "@/components/landing/scroll-story/Model3DBeat";

/**
 * One continuous stage — hero spindle extends into CAD grid and full 2D profile.
 */
export function MakeStage() {
  const uid = useId().replace(/:/g, "");
  const glassId = `esi-make-glass-${uid}`;
  const ox = CAD_SKETCH_ORIGIN.x;
  const oy = CAD_SKETCH_ORIGIN.y;
  const { spindle } = useScrollStoryMotion();

  return (
    <div className="esi-ss-make-stage" aria-hidden>
      <div className="esi-ss-make-vignette" />
      <div className="esi-ss-make-handoff-ring" />
      <div className="esi-ss-make-handoff-ring esi-ss-make-handoff-ring--2" />
      <div className="esi-ss-make-bloom" />
      <div className="esi-ss-make-shock" />
      <div className="esi-ss-make-scan" />

      <div className="esi-ss-make-grid">
        <div className="esi-ss-make-grid-lines" />
        <div className="esi-ss-make-grid-ripple" />
      </div>

      <svg className="esi-ss-make-connect" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id={`esi-connect-grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--esi-signature, #ff5722)" stopOpacity={0.65} />
            <stop offset="100%" stopColor="var(--esi-signature, #ff5722)" stopOpacity={0.22} />
          </linearGradient>
        </defs>
        <path
          className="esi-ss-make-connect-glow"
          pathLength={1}
          d="M 50 30 C 58 36 58 42 50 47"
          fill="none"
          stroke="var(--esi-signature, #ff5722)"
          strokeWidth={2.4}
          strokeLinecap="round"
        />
        <path
          className="esi-ss-make-connect-thread"
          pathLength={1}
          d="M 50 30 C 58 36 58 42 50 47"
          fill="none"
          stroke={`url(#esi-connect-grad-${uid})`}
          strokeWidth={1.2}
          strokeLinecap="round"
        />
      </svg>

      <div className="esi-ss-make-spindle-wrap">
        <ScrollStorySpindle {...spindle} />
      </div>

      <div className="esi-ss-make-tile">
        <svg viewBox="0 0 48 64" className="esi-ss-make-tile-icon" aria-hidden>
          <path d="M12 50 L12 30 L24 22 L36 30 L36 50 L24 58 Z" fill="none" stroke="currentColor" strokeWidth={1.5} />
          <line x1="24" y1="22" x2="24" y2="58" stroke="currentColor" strokeWidth={1.2} />
          <line x1="12" y1="30" x2="24" y2="38" stroke="currentColor" strokeWidth={1} opacity={0.7} />
          <line x1="36" y1="30" x2="24" y2="38" stroke="currentColor" strokeWidth={1} opacity={0.7} />
        </svg>
        <span className="esi-ss-make-tile-label">CAD SOFTWARE</span>
      </div>

      <div className="esi-ss-make-cursor" />

      <div className="esi-ss-make-sketch-wrap">
        <div className="esi-ss-sketch-hud">
          <span className="esi-ss-sketch-hud-step">
            STEP <span className="esi-ss-sketch-hud-num" />
          </span>
          <span className="esi-ss-sketch-hud-label" />
        </div>
        <div className="esi-ss-make-pen" />
        <svg viewBox="340 230 520 190" className="esi-ss-sketch-svg esi-ss-make-sketch-svg" aria-hidden>
          <defs>
            <linearGradient id={glassId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(255, 255, 255, 0.1)" />
              <stop offset="100%" stopColor="rgba(10, 12, 18, 0.55)" />
            </linearGradient>
            <filter id={`esi-make-glow-${uid}`}>
              <feGaussianBlur stdDeviation="1.5" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <g transform={`translate(${ox}, ${oy})`}>
            <path
              className="esi-ss-sk-seg esi-ss-sk-seg--construct"
              pathLength={1}
              d={CAR_CONSTRUCTION_D}
              fill="none"
              stroke="var(--esi-signature, #ff5722)"
              strokeWidth={2.2}
              strokeLinecap="round"
            />
            <path
              className="esi-ss-sk-seg esi-ss-sk-seg--baseline"
              pathLength={1}
              d={CAR_BASELINE_D}
              fill="none"
              stroke="var(--esi-signature, #ff5722)"
              strokeWidth={2.4}
              strokeLinecap="round"
            />
            <path className="esi-ss-sk-seg esi-ss-sk-seg--roof" pathLength={1} d={CAR_BODY_ROOF_D} fill="none" stroke="#fff" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
            <path className="esi-ss-sk-seg esi-ss-sk-seg--body" pathLength={1} d={CAR_BODY_D} fill="none" stroke="#fff" strokeWidth={2.4} strokeLinejoin="round" />
            <path className="esi-ss-sk-seg esi-ss-sk-seg--glass" pathLength={1} d={CAR_GLASS_D} fill={`url(#${glassId})`} stroke="rgba(255,255,255,0.75)" strokeWidth={1.8} strokeLinejoin="round" />
            {[CAR_REAR_WHEEL, CAR_FRONT_WHEEL].map((w, i) => (
              <g key={i} className={`esi-ss-sk-wheel esi-ss-sk-wheel--${i}`}>
                <ellipse cx={w.x} cy={w.y} rx={CAR_SIDE_WHEEL_RX} ry={CAR_SIDE_WHEEL_RY} fill="rgba(6,8,14,0.9)" stroke="#fff" strokeWidth={2} />
                <circle cx={w.x} cy={w.y} r={4} fill="#fff" />
              </g>
            ))}
          </g>
        </svg>
        <div className="esi-ss-sketch-legend">
          <span>2D SIDE PROFILE</span>
        </div>
      </div>

      <Model3DBeat />
      <DimensionBridge />
    </div>
  );
}
