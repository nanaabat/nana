"use client";

import dynamic from "next/dynamic";
import { extrudePhase, stancePhase } from "@/lib/landing/car-features";
import { useScrollStoryMotion } from "@/components/landing-aba/scroll-story/scroll-story-motion";

const CarBuild3DCanvas = dynamic(
  () =>
    import("@/components/landing-aba/scroll-story/CarBuild3DCanvas").then((m) => ({
      default: m.CarBuild3DCanvas,
    })),
  { ssr: false, loading: () => null },
);

/** Inline 3D build — same frame as the 2D sketch, one continuous extrude. */
export function Model3DBeat() {
  const { beatId, sketchHandoff, model3dProgress, focus } = useScrollStoryMotion();
  const active =
    model3dProgress > 0.004 || (beatId === "model3d" && focus > 0.03) || sketchHandoff > 0.08;
  if (!active) return null;

  const progress = model3dProgress;
  const ext = extrudePhase(progress);
  const stance = stancePhase(progress);
  const depthPct = Math.round((stance > 0 ? 1 : ext) * 100);
  const label = stance > 0.45 ? "DRIVE-READY" : ext > 0.12 ? "PULLING INTO DEPTH" : "EXTRUDING";

  return (
    <div
      className="esi-ss-build-overlay"
      style={{ ["--esi-ss-build-opacity" as string]: Math.min(1, sketchHandoff * 1.15 + focus * 0.35).toFixed(3) }}
      aria-hidden
    >
      <div className="esi-ss-build-readout">
        <span className="esi-ss-build-readout-dims">2D → 3D</span>
        <span className="esi-ss-build-readout-label">{label}</span>
        <div className="esi-ss-build-readout-bar">
          <div className="esi-ss-build-readout-fill" style={{ width: `${depthPct}%` }} />
        </div>
      </div>
      <div className="esi-ss-make-3d-wrap">
        <CarBuild3DCanvas progress={progress} inline />
      </div>
    </div>
  );
}
