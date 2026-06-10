"use client";

import dynamic from "next/dynamic";
import { BUILD_STEPS, buildStepState } from "@/lib/landing/car-features";
import { useScrollStoryMotion } from "@/components/landing/scroll-story/scroll-story-motion";

const CarBuild3DCanvas = dynamic(
  () =>
    import("@/components/landing/scroll-story/CarBuild3DCanvas").then((m) => ({
      default: m.CarBuild3DCanvas,
    })),
  { ssr: false, loading: () => <div className="esi-ss-m3d-canvas esi-ss-m3d-canvas--loading" /> },
);

export function Model3DBeat() {
  const { beatId, localT, focus, sketchHandoff } = useScrollStoryMotion();
  const handoff = sketchHandoff > 0;
  const active = handoff || (beatId === "model3d" && focus > 0.05);
  const progress = beatId === "model3d" ? localT : 0;
  const { phase, step } = buildStepState(progress);
  const workshopLive = !handoff && beatId === "model3d" && focus > 0.2;

  return (
    <div
      className={`esi-ss-m3d-workshop${handoff ? " esi-ss-m3d-workshop--handoff" : ""}${workshopLive ? " esi-ss-m3d-workshop--live" : ""}`}
      style={{ ["--esi-m3d-handoff" as string]: sketchHandoff.toFixed(3) }}
    >
      <aside
        className="esi-ss-m3d-panel"
        aria-label="Build sequence"
        aria-hidden={handoff}
      >
        <header className="esi-ss-m3d-panel-head">
          <span className="esi-ss-m3d-panel-tag">ASSEMBLY</span>
          <span className="esi-ss-m3d-panel-count">
            {phase}/{BUILD_STEPS.length - 1}
          </span>
        </header>
        <ol className="esi-ss-m3d-parts">
          {BUILD_STEPS.map((s, i) => {
            const state = i < phase ? "done" : i === phase ? "active" : "pending";
            return (
              <li key={s.label} className={`esi-ss-m3d-part esi-ss-m3d-part--${state}`}>
                <span className="esi-ss-m3d-part-idx">{String(i + 1).padStart(2, "0")}</span>
                <span className="esi-ss-m3d-part-body">
                  <span className="esi-ss-m3d-part-name">{s.label}</span>
                  <span className="esi-ss-m3d-part-desc">{s.desc}</span>
                </span>
                {state === "done" && <span className="esi-ss-m3d-part-check" aria-hidden>✓</span>}
                {state === "active" && <span className="esi-ss-m3d-part-pulse" aria-hidden />}
              </li>
            );
          })}
        </ol>
        <div className="esi-ss-m3d-panel-progress">
          <div
            className="esi-ss-m3d-panel-bar"
            style={{ width: `${(phase / Math.max(BUILD_STEPS.length - 1, 1)) * 100}%` }}
          />
        </div>
        <p className="esi-ss-m3d-panel-credit">Computed from 2D sketch paths</p>
      </aside>

      <div className={`esi-ss-m3d-viewport${handoff ? " esi-ss-m3d-viewport--handoff" : ""}`}>
        {handoff && (
          <div className="esi-ss-m3d-handoff-hud">
            <span className="esi-ss-m3d-handoff-tag">DIMENSION SHIFT</span>
            <span className="esi-ss-m3d-handoff-title">2D → 3D</span>
            <div className="esi-ss-m3d-handoff-track">
              <div className="esi-ss-m3d-handoff-fill" />
            </div>
          </div>
        )}

        {!handoff && (
          <div className="esi-ss-m3d-hud">
            <span className="esi-ss-m3d-hud-step">
              STEP <span className="esi-ss-m3d-hud-num">{phase + 1}</span>
            </span>
            <span className="esi-ss-m3d-hud-label">{step.label}</span>
            <span className="esi-ss-m3d-hud-desc">{step.desc}</span>
          </div>
        )}

        <div className="esi-ss-m3d-canvas-wrap">
          {handoff && <div className="esi-ss-m3d-canvas-scan" aria-hidden />}
          {active && <CarBuild3DCanvas progress={progress} handoff={handoff} />}
        </div>
      </div>
    </div>
  );
}
