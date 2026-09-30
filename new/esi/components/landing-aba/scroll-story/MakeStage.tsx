"use client";

import { useId } from "react";
import { ScrollStorySpindle } from "@/components/landing-aba/scroll-story/ScrollStorySpindle";
import { useScrollStoryMotion } from "@/components/landing-aba/scroll-story/scroll-story-motion";
import {
  CAD_SKETCH_ORIGIN,
  CAR_BODY_D,
  CAR_BODY_ROOF_D,
  CAR_GLASS_D,
  CAR_BASELINE_D,
  CAR_BRANCH_BODY_D,
  CAR_BRANCH_GLASS_D,
  CAR_CONSTRUCTION_D,
  CAR_FRONT_WHEEL,
  CAR_REAR_WHEEL,
  CAR_SIDE_WHEEL_RX,
  CAR_SIDE_WHEEL_RY,
  SKETCH_VIEWBOX,
} from "@/lib/landing/car-side-profile";
import { TM_HUB_FILL, TM_INK_SOLID, tmInk } from "@/lib/theme/svg-ink";

/**
 * One continuous stage hero spindle extends into CAD grid and full 2D profile.
 */
export function MakeStage() {
  const uid = useId().replace(/:/g, "");
  const glassId = `esi-make-glass-${uid}`;
  const ox = CAD_SKETCH_ORIGIN.x;
  const oy = CAD_SKETCH_ORIGIN.y;
  const { spindle, hud } = useScrollStoryMotion();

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
            <stop offset="0%" stopColor="var(--esi-ss-accent, #86868b)" stopOpacity={0.65} />
            <stop offset="100%" stopColor="var(--esi-ss-accent, #86868b)" stopOpacity={0.22} />
          </linearGradient>
        </defs>
        <path
          className="esi-ss-make-connect-glow"
          pathLength={1}
          d="M 50 30 C 58 36 58 42 50 47"
          fill="none"
          stroke="var(--esi-ss-accent, #86868b)"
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
        <span className="esi-ss-make-tile-label">DIGITAL CREATIVE TOOL</span>
      </div>

      <div className="esi-ss-make-cursor" />

      <div className="esi-ss-make-sketch-wrap">
        <div className="esi-ss-sketch-hud">
          <span className="esi-ss-sketch-hud-step">{hud.step}</span>
          <span className="esi-ss-sketch-hud-label">{hud.label}</span>
        </div>
        <div className="esi-ss-make-pen" />
        <svg
          viewBox={`${SKETCH_VIEWBOX.x} ${SKETCH_VIEWBOX.y} ${SKETCH_VIEWBOX.w} ${SKETCH_VIEWBOX.h}`}
          preserveAspectRatio="xMidYMid meet"
          className="esi-ss-sketch-svg esi-ss-make-sketch-svg"
          aria-hidden
        >
          <defs>
            <linearGradient id={glassId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={tmInk(0.1)} />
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
            <g className="esi-ss-sk-ghost">
              <path d={CAR_BODY_D} fill="none" stroke={tmInk(0.9)} strokeWidth={1.6} strokeDasharray="5 7" strokeLinejoin="round" />
              <path d={CAR_GLASS_D} fill="none" stroke={tmInk(0.7)} strokeWidth={1.2} strokeDasharray="4 6" strokeLinejoin="round" />
            </g>

            <path
              data-sk="construct"
              className="esi-ss-sk-seg esi-ss-sk-seg--construct"
              pathLength={1}
              d={CAR_CONSTRUCTION_D}
              fill="none"
              stroke="var(--esi-ss-accent, #86868b)"
              strokeWidth={2.2}
              strokeLinecap="round"
            />
            <path
              data-sk="baseline"
              className="esi-ss-sk-seg esi-ss-sk-seg--baseline"
              pathLength={1}
              d={CAR_BASELINE_D}
              fill="none"
              stroke="var(--esi-ss-accent, #86868b)"
              strokeWidth={2.4}
              strokeLinecap="round"
            />
            <path data-sk="roof" className="esi-ss-sk-seg esi-ss-sk-seg--roof" pathLength={1} d={CAR_BODY_ROOF_D} fill="none" stroke={TM_INK_SOLID} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
            <path data-sk="body" className="esi-ss-sk-seg esi-ss-sk-seg--body" pathLength={1} d={CAR_BODY_D} fill="none" stroke={TM_INK_SOLID} strokeWidth={2.4} strokeLinejoin="round" />
            <path data-sk="glass" className="esi-ss-sk-seg esi-ss-sk-seg--glass" pathLength={1} d={CAR_GLASS_D} fill={`url(#${glassId})`} stroke={tmInk(0.75)} strokeWidth={1.8} strokeLinejoin="round" />

            <path data-sk="branch-body" className="esi-ss-sk-seg esi-ss-sk-branch esi-ss-sk-branch--body" pathLength={1} d={CAR_BRANCH_BODY_D} fill="none" strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round" />
            <path data-sk="branch-glass" className="esi-ss-sk-seg esi-ss-sk-branch esi-ss-sk-branch--glass" pathLength={1} d={CAR_BRANCH_GLASS_D} fill={`url(#${glassId})`} strokeWidth={1.8} strokeLinejoin="round" />

            {[CAR_REAR_WHEEL, CAR_FRONT_WHEEL].map((w, i) => (
              <g key={i} className={`esi-ss-sk-wheel esi-ss-sk-wheel--${i}`}>
                <ellipse cx={w.x} cy={w.y} rx={CAR_SIDE_WHEEL_RX} ry={CAR_SIDE_WHEEL_RY} fill="rgba(6,8,14,0.9)" stroke={TM_INK_SOLID} strokeWidth={2} />
                <circle cx={w.x} cy={w.y} r={4} fill={TM_HUB_FILL} />
              </g>
            ))}
          </g>
        </svg>
        <div className="esi-ss-sketch-legend">
          <span>2D SIDE PROFILE</span>
        </div>
      </div>
    </div>
  );
}
