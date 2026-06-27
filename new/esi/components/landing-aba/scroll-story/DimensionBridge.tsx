"use client";

import { useScrollStoryMotion } from "@/components/landing-aba/scroll-story/scroll-story-motion";

/** Floating 2D → 3D bridge during sketch handoff. */
export function DimensionBridge() {
  const { sketchHandoff, beatId } = useScrollStoryMotion();
  const t = sketchHandoff;
  if (t <= 0.02) return null;

  const label =
    beatId === "model3d"
      ? t < 0.35
        ? "EXTRUDING DEPTH"
        : t < 0.72
          ? "3D BUILD LIVE"
          : "SETTLING STANCE"
      : beatId === "sketch"
        ? t < 0.45
          ? "PROFILE LOCKED"
          : "EXTRUDING DEPTH"
        : t > 0.55
          ? "3D BUILD LIVE"
          : "HANDOFF";

  return (
    <div
      className="esi-ss-dim-bridge"
      style={{ ["--esi-bridge-t" as string]: t.toFixed(3) }}
      aria-hidden
    >
      <div className="esi-ss-dim-bridge__pill">
        <span className="esi-ss-dim-bridge__dim esi-ss-dim-bridge__dim--2d">2D</span>
        <span className="esi-ss-dim-bridge__arrow">
          <span className="esi-ss-dim-bridge__arrow-fill" />
        </span>
        <span className="esi-ss-dim-bridge__dim esi-ss-dim-bridge__dim--3d">3D</span>
      </div>
      <span className="esi-ss-dim-bridge__label">{label}</span>
      <div className="esi-ss-dim-bridge__meter">
        <div className="esi-ss-dim-bridge__meter-fill" />
      </div>
    </div>
  );
}
