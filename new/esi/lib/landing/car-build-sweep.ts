/**
 * Continuous extrude sweep — the 2D profile is pulled into 3D as ONE gesture.
 *
 * Just like the pen draws the side profile in a single flowing stroke, the
 * extrusion travels rear → front as a wave: each slice of the car is pulled
 * into depth as the wavefront passes it. No discrete "assembly steps".
 */
import { profileSideBounds, WHEEL_CENTERS_3D } from "@/lib/landing/car-profile-unified";
import { FEATURE_SVG, pathCentroidXZ } from "@/lib/landing/car-profile-mesh";
import type { FeatureId } from "@/lib/landing/car-features";

const bounds = profileSideBounds();
const spanX = Math.max(1e-6, bounds.maxX - bounds.minX);

/** Normalised position along the car length: 0 = rear, 1 = front. */
function uOf(x: number): number {
  return Math.max(0, Math.min(1, (x - bounds.minX) / spanX));
}

/** How wide the extrude wavefront is (in normalised length). Wider = softer, more overlap. */
export const SWEEP_BAND = 0.62;

const panelU = {
  door: uOf(pathCentroidXZ(FEATURE_SVG.door).x),
  chassis: uOf(pathCentroidXZ(FEATURE_SVG.chassis).x),
  hood: uOf(pathCentroidXZ(FEATURE_SVG.hood).x),
  rearQuarter: uOf(pathCentroidXZ(FEATURE_SVG.rearQuarter).x),
  glass: uOf(pathCentroidXZ(FEATURE_SVG.glass).x),
  sill: uOf(pathCentroidXZ(FEATURE_SVG.sill).x),
};

/** Where each feature sits along the sweep (rear → front). */
export const FEATURE_U: Record<FeatureId, number> = {
  rearTyreNear: uOf(WHEEL_CENTERS_3D[0].x),
  rearTyreFar: uOf(WHEEL_CENTERS_3D[0].x),
  frontTyreNear: uOf(WHEEL_CENTERS_3D[1].x),
  frontTyreFar: uOf(WHEEL_CENTERS_3D[1].x),
  door: panelU.door,
  chassis: panelU.chassis,
  hood: panelU.hood,
  rearQuarter: panelU.rearQuarter,
  glass: panelU.glass,
  sill: panelU.sill,
  lights: 0.98,
};

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/**
 * Continuous wavefront. `phase` 0→1 walks the front from the rear of the car
 * (and a band before it) to past the nose, so a slice at `u` ramps 0→1 as the
 * front sweeps over it.
 */
export function sweepAt(phase: number, u: number): number {
  const front = phase * (1 + SWEEP_BAND);
  const raw = (front - u) / SWEEP_BAND;
  return smooth(Math.max(0, Math.min(1, raw)));
}

export function featureSweep(phase: number, feature: FeatureId): number {
  return sweepAt(phase, FEATURE_U[feature]);
}
