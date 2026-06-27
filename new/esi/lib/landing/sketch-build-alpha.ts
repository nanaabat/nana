import {
  bodyBuild,
  glassBuild,
  stancePhase,
  wheelBuild,
  type FeatureId,
} from "@/lib/landing/car-features";

/** 1 = show 2D line, 0 = fully replaced by 3D solid. */
export function replaceAlpha(progress: number, built: number): number {
  if (progress <= 0) return 1;
  return Math.max(0, 1 - Math.min(1, built));
}

/** Both axles build together — kept for the 2D overlay. */
export function axleTyreBuilt(progress: number, _axle: 0 | 1): number {
  return wheelBuild(progress);
}

/** Ground line lingers through the extrude, then yields to the road as the car settles. */
export function sketchGroundAlpha(progress: number): number {
  if (progress <= 0) return 1;
  return Math.max(0, 1 - stancePhase(progress));
}

export function sketchGlassAlpha(progress: number): number {
  if (progress <= 0) return 1;
  return Math.max(0, 1 - glassBuild(progress));
}

/** Body + roof outlines dissolve as the single profile gains depth. */
export function sketchBodyAlpha(progress: number): number {
  if (progress <= 0) return 1;
  return Math.max(0, 1 - bodyBuild(progress));
}

export function sketchRoofAlpha(progress: number): number {
  return sketchBodyAlpha(progress);
}

export function profileLineAlpha(
  progress: number,
  feature: FeatureId | "ground" | "body" | "glass" | "wheel0" | "wheel1",
): number {
  if (progress <= 0) return 1;
  switch (feature) {
    case "ground":
      return sketchGroundAlpha(progress);
    case "glass":
      return sketchGlassAlpha(progress);
    case "body":
      return sketchBodyAlpha(progress);
    case "wheel0":
    case "wheel1":
    case "rearTyreNear":
    case "rearTyreFar":
    case "frontTyreNear":
    case "frontTyreFar":
      return Math.max(0, 1 - wheelBuild(progress));
    default:
      return sketchBodyAlpha(progress);
  }
}
