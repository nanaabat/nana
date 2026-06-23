import * as THREE from "three";
import {
  bodyProfileLine,
  glassProfileLine,
  groundProfileLine,
  profileLookTarget,
  WHEEL_CENTERS_3D,
  WHEEL_RX,
  WHEEL_RY,
} from "@/lib/landing/car-profile-unified";
import { featureSweep } from "@/lib/landing/car-build-sweep";

export {
  profileLookTarget,
  bodyProfileLine,
  glassProfileLine,
  groundProfileLine,
  WHEEL_RX,
  WHEEL_RY,
};

export const WHEEL_CENTERS = WHEEL_CENTERS_3D;

export type FeatureId =
  | "rearTyreNear"
  | "rearTyreFar"
  | "frontTyreNear"
  | "frontTyreFar"
  | "door"
  | "chassis"
  | "hood"
  | "rearQuarter"
  | "glass"
  | "sill"
  | "lights";

export const BUILD_STEPS = [
  { label: "2D COMPLETE", feature: null, desc: "Finished sketch profile — build starts here" },
  { label: "REAR TYRE · L", feature: "rearTyreNear" as FeatureId, desc: "Mount rear left tyre from profile" },
  { label: "REAR TYRE · R", feature: "rearTyreFar" as FeatureId, desc: "Mount rear right tyre from profile" },
  { label: "FRONT TYRE · L", feature: "frontTyreNear" as FeatureId, desc: "Mount front left tyre from profile" },
  { label: "FRONT TYRE · R", feature: "frontTyreFar" as FeatureId, desc: "Mount front right tyre from profile" },
  { label: "DOOR", feature: "door" as FeatureId, desc: "Extrude door region → attach" },
  { label: "BODY SHELL", feature: "chassis" as FeatureId, desc: "Extrude CAR_BODY_D → full shell" },
  { label: "HOOD", feature: "hood" as FeatureId, desc: "Extrude hood region → attach" },
  { label: "REAR BODY", feature: "rearQuarter" as FeatureId, desc: "Extrude rear quarter → attach" },
  { label: "GLASS", feature: "glass" as FeatureId, desc: "Extrude greenhouse glass" },
  { label: "SILL", feature: "sill" as FeatureId, desc: "Extrude sill strip" },
  { label: "LIGHTS", feature: "lights" as FeatureId, desc: "Mount head & tail lamps" },
  { label: "READY", feature: null, desc: "Drive-ready on road" },
] as const;

export const DRIVE_STANCE = {
  carYaw: Math.PI / 5,
  frontSteer: 0.24,
  cameraOffset: new THREE.Vector3(2.65, 2.05, 0.3),
  cameraLookLift: 0.38,
} as const;

/**
 * The model3d beat is one continuous gesture:
 *   0 .. SWEEP_END  →  extrude wave (flat profile pulled into depth, rear→front)
 *   SWEEP_END .. 1  →  settle into drive stance (yaw, road, lights)
 */
export const SWEEP_END = 0.82;

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function smooth(t: number) {
  return t * t * (3 - 2 * t);
}

/** 0→1 across the extrude portion of the beat. */
export function extrudePhase(progress: number): number {
  return clamp01(progress / SWEEP_END);
}

/** 0→1 across the settle-into-stance tail of the beat. */
export function stancePhase(progress: number): number {
  return smooth(clamp01((progress - SWEEP_END) / (1 - SWEEP_END)));
}

/**
 * Clean, non-clashing build order — each is the SAME 2D shape gaining depth:
 *   wheels first → body shell inflates → glass wraps on.
 * All driven by the single extrude phase so it reads as one continuous gesture.
 */
export function wheelBuild(progress: number): number {
  return smooth(clamp01(extrudePhase(progress) / 0.4));
}

export function bodyBuild(progress: number): number {
  return smooth(clamp01((extrudePhase(progress) - 0.08) / 0.82));
}

export function glassBuild(progress: number): number {
  return smooth(clamp01((extrudePhase(progress) - 0.52) / 0.48));
}

export function buildStepState(localT: number) {
  const n = BUILD_STEPS.length;
  const scaled = clamp01(localT) * n;
  const phase = Math.min(n - 1, Math.floor(scaled));
  const phaseT = scaled - phase;
  return { phase, phaseT, step: BUILD_STEPS[phase], globalT: localT };
}

export function stepProgress(localT: number, stepIndex: number): number {
  const n = BUILD_STEPS.length;
  const start = stepIndex / n;
  const end = (stepIndex + 1) / n;
  return clamp01((localT - start) / Math.max(end - start, 1e-6));
}

export function stepAt(localT: number, stepIndex: number): number {
  return smooth(stepProgress(localT, stepIndex));
}

export function stanceBlend(progress: number, _handoff = false): number {
  return stancePhase(progress);
}

/** Continuous extrude amount for a feature — driven by the rear→front sweep. */
export function featureProgress(progress: number, feature: FeatureId, _handoff = false): number {
  return featureSweep(extrudePhase(progress), feature);
}
