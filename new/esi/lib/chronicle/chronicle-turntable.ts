import * as THREE from "three";
import { chronicleOrbitViewPose } from "@/lib/chronicle/chronicle-orbit-rig";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";

export type ChronicleFraming = "horizontal" | "vertical" | "square";

export const CHRONICLE_FRAMING_ASPECT: Record<ChronicleFraming, string> = {
  horizontal: "16 / 10",
  vertical: "4 / 5",
  square: "1 / 1",
};

/** One full turn. Slow enough to read the form, quick enough to see every side. */
export const CHRONICLE_TURNTABLE_SECONDS = 14;

const MAX_FLIP_STILLS = 24;

function hasMesh(frame: PublicChronicleFrame): boolean {
  return Boolean(frame.modelRefs?.length || frame.modelUrl);
}

/** The last Seal with a display mesh, else the newest moment with one. Frames are oldest first. */
export function pickFinalSealFrame(
  frames: PublicChronicleFrame[] | null | undefined,
): PublicChronicleFrame | null {
  if (!frames?.length) return null;
  for (let i = frames.length - 1; i >= 0; i--) {
    const frame = frames[i]!;
    if (frame.isSealTip && hasMesh(frame)) return frame;
  }
  for (let i = frames.length - 1; i >= 0; i--) {
    const frame = frames[i]!;
    if (hasMesh(frame)) return frame;
  }
  return null;
}

/** Viewport stills from the last version back to the first, one per image. */
export function lastToFirstStills(frames: PublicChronicleFrame[] | null | undefined): string[] {
  if (!frames?.length) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (let i = frames.length - 1; i >= 0 && out.length < MAX_FLIP_STILLS; i--) {
    const frame = frames[i]!;
    const url = frame.previewKind === "image" ? frame.previewUrl : null;
    if (!url || seen.has(url)) continue;
    seen.add(url);
    out.push(url);
  }
  return out;
}

/**
 * Framing from the model's silhouette in the default Perspective view, the same
 * shot every vault opens on. Wide forms read horizontal, towers read vertical.
 */
export function chronicleFramingOf(box: THREE.Box3): ChronicleFraming {
  if (box.isEmpty()) return "square";
  const pose = chronicleOrbitViewPose("perspective", 1);
  const forward = new THREE.Vector3(...pose.position).normalize().negate();
  const worldUp = new THREE.Vector3(...pose.up);
  const right = new THREE.Vector3().crossVectors(forward, worldUp).normalize();
  const screenUp = new THREE.Vector3().crossVectors(right, forward).normalize();
  const center = box.getCenter(new THREE.Vector3());
  const corner = new THREE.Vector3();
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < 8; i++) {
    corner
      .set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z)
      .sub(center);
    const x = corner.dot(right);
    const y = corner.dot(screenUp);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const width = maxX - minX;
  const height = maxY - minY;
  if (height <= 1e-9) return "horizontal";
  const ratio = width / height;
  if (ratio > 1.2) return "horizontal";
  if (ratio < 0.85) return "vertical";
  return "square";
}
