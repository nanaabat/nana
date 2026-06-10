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

export function buildStepState(localT: number) {
  const n = BUILD_STEPS.length;
  const scaled = clamp01(localT) * n;
  const phase = Math.min(n - 1, Math.floor(scaled));
  const phaseT = scaled - phase;
  return { phase, phaseT, step: BUILD_STEPS[phase], globalT: localT };
}

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

export function stepProgress(localT: number, stepIndex: number): number {
  const n = BUILD_STEPS.length;
  const start = stepIndex / n;
  const end = (stepIndex + 1) / n;
  return clamp01((localT - start) / Math.max(end - start, 1e-6));
}

export function stepAt(localT: number, stepIndex: number): number {
  const t = stepProgress(localT, stepIndex);
  return t * t * (3 - 2 * t);
}

export function stanceBlend(localT: number, handoff: boolean): number {
  if (handoff) return 0;
  const lights = stepAt(localT, BUILD_STEPS.length - 2);
  const ready = stepAt(localT, BUILD_STEPS.length - 1);
  const sill = stepAt(localT, BUILD_STEPS.length - 3);
  return clamp01(sill * 0.1 + lights * 0.35 + ready * 0.95);
}

export function featureProgress(progress: number, feature: FeatureId, handoff: boolean): number {
  if (handoff) return 0;
  const idx = BUILD_STEPS.findIndex((s) => s.feature === feature);
  if (idx < 0) return 0;
  const active = stepAt(progress, idx);
  const later = buildStepState(progress).phase > idx;
  return later ? 1 : active;
}
