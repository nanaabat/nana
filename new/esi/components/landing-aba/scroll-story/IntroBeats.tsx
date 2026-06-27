"use client";

import { type ReactNode } from "react";
import { ChronicleDial } from "@/components/landing-aba/scroll-story/ChronicleDial";
import { tmInk } from "@/lib/theme/svg-ink";

function BeatShell({ layer, children }: { layer: string; children: ReactNode }) {
  return (
    <div className={`esi-ss-beat esi-ss-beat--${layer}`} data-layer={layer}>
      {children}
    </div>
  );
}

/** 01 — Time machine wakes on the Chronicle dial. */
export function AwakenBeat() {
  return (
    <BeatShell layer="spindle">
      <div className="esi-ss-awaken-stage">
        <div className="esi-ss-beat-hud">
          <span className="esi-ss-beat-hud-step">01</span>
          <span className="esi-ss-beat-hud-label">TIME MACHINE</span>
        </div>
        <div className="esi-ss-awaken-bloom" aria-hidden />
        <ChronicleDial label="CHRONICLE" sublabel="TIME MACHINE" />
        <p className="esi-ss-awaken-status">ONLINE</p>
        <div className="esi-ss-awaken-scan" aria-hidden />
      </div>
    </BeatShell>
  );
}

/** 02 — Hover CAD software → light grid workspace. */
export function OpenBeat() {
  return (
    <BeatShell layer="open">
      <div className="esi-ss-open-stage">
        <div className="esi-ss-beat-hud">
          <span className="esi-ss-beat-hud-step">02</span>
          <span className="esi-ss-beat-hud-label">OPEN CAD</span>
        </div>

        <div className="esi-ss-open-tile">
          <svg viewBox="0 0 48 64" className="esi-ss-open-cube" aria-hidden>
            <path d="M12 50 L12 30 L24 22 L36 30 L36 50 L24 58 Z" fill="none" stroke="currentColor" strokeWidth={1.5} />
            <line x1="24" y1="22" x2="24" y2="58" stroke="currentColor" strokeWidth={1.2} />
            <line x1="12" y1="30" x2="24" y2="38" stroke="currentColor" strokeWidth={1} opacity={0.7} />
            <line x1="36" y1="30" x2="24" y2="38" stroke="currentColor" strokeWidth={1} opacity={0.7} />
          </svg>
          <span className="esi-ss-open-tile-label">CAD SOFTWARE</span>
        </div>

        <div className="esi-ss-open-cursor" aria-hidden />

        <div className="esi-ss-open-workspace" aria-hidden>
          <div className="esi-ss-open-workspace-grid" />
        </div>
      </div>
    </BeatShell>
  );
}

/** 03 — CAD links to the time machine; build can begin. */
export function SyncBeat() {
  return (
    <BeatShell layer="sync">
      <div className="esi-ss-sync-stage">
        <div className="esi-ss-beat-hud">
          <span className="esi-ss-beat-hud-step">03</span>
          <span className="esi-ss-beat-hud-label">CONNECT</span>
        </div>

        <div className="esi-ss-sync-bridge" aria-hidden>
          <svg viewBox="0 0 900 320" className="esi-ss-sync-svg" preserveAspectRatio="xMidYMid meet">
            <defs>
              <linearGradient id="esi-ss-sync-beam" x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" stopColor={tmInk(0.12)} />
                <stop offset="45%" stopColor={tmInk(0.55)} />
                <stop offset="55%" stopColor={tmInk(0.95)} />
                <stop offset="100%" stopColor={tmInk(0.12)} />
              </linearGradient>
            </defs>
            <path
              className="esi-ss-sync-beam"
              pathLength={1}
              d="M 200 160 C 340 160, 420 160, 450 160 C 480 160, 560 160, 700 160"
              fill="none"
              stroke="url(#esi-ss-sync-beam)"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
            <circle className="esi-ss-sync-pulse" r={6} fill="var(--esi-ss-accent, #86868b)">
              <animateMotion dur="1.4s" repeatCount="indefinite" path="M 200 160 L 700 160" />
            </circle>
          </svg>
        </div>

        <div className="esi-ss-sync-nodes">
          <div className="esi-ss-sync-node esi-ss-sync-node--tm">
            <ChronicleDial className="esi-ss-dial--compact" label="TIME MACHINE" />
          </div>
          <div className="esi-ss-sync-lock" aria-hidden>
            <span className="esi-ss-sync-lock-icon">⬡</span>
            <span className="esi-ss-sync-lock-label">LINKED</span>
          </div>
          <div className="esi-ss-sync-node esi-ss-sync-node--cad">
            <div className="esi-ss-sync-cad-win">
              <header className="esi-ss-sync-cad-bar">coupe_v01.3dm</header>
              <div className="esi-ss-sync-cad-grid" />
            </div>
          </div>
        </div>

        <p className="esi-ss-sync-caption">CAD ↔ CHRONICLE</p>
      </div>
    </BeatShell>
  );
}
