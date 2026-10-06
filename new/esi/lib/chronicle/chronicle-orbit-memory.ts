import * as THREE from "three";
import type { ChronicleOrbitPose } from "@/lib/chronicle/chronicle-orbit-rig";

export type ChronicleMeshBounds = { min: [number, number, number]; max: [number, number, number] };
export type ChronicleFrameRef = { url: string; matrix?: number[] | null };

type Slot = { box: THREE.Box3 | null; pose: ChronicleOrbitPose | null };

/**
 * One camera per sheet. Vault, Chronicle, Moments, and Seals read the same frame,
 * so scrubbing through time does not re-center or re-scale the model.
 */
const slots = new Map<string, Slot>();

function slot(scope: string): Slot {
  let hit = slots.get(scope);
  if (!hit) {
    hit = { box: null, pose: null };
    slots.set(scope, hit);
  }
  return hit;
}

export function chronicleOrbitScope(projectId: string, sheet?: string | null): string {
  return `${projectId}:${(sheet ?? "").trim().toLowerCase()}`;
}

/** The frame only grows, so an earlier moment never makes the camera jump in. */
export function growChronicleOrbitFrame(scope: string | null, box: THREE.Box3): THREE.Box3 {
  if (!scope) return box.clone();
  const memory = slot(scope);
  if (memory.box) memory.box.union(box);
  else memory.box = box.clone();
  return memory.box.clone();
}

/** Null until someone orbits, zooms, or picks a view. Null means the default Perspective. */
export function readChronicleOrbitPose(scope: string | null): ChronicleOrbitPose | null {
  if (!scope) return null;
  return slots.get(scope)?.pose ?? null;
}

export function rememberChronicleOrbitPose(scope: string | null, pose: ChronicleOrbitPose): void {
  if (!scope) return;
  slot(scope).pose = pose;
}

/** Union of every piece already parsed, placed by its column-major matrix. */
export function chronicleRefsBox(
  refs: ChronicleFrameRef[],
  boundsOf: (url: string) => ChronicleMeshBounds | null,
): THREE.Box3 | null {
  const out = new THREE.Box3();
  const piece = new THREE.Box3();
  const matrix = new THREE.Matrix4();
  let any = false;
  for (const ref of refs) {
    const bounds = boundsOf(ref.url);
    if (!bounds) continue;
    piece.min.fromArray(bounds.min);
    piece.max.fromArray(bounds.max);
    if (ref.matrix && ref.matrix.length === 16) {
      piece.applyMatrix4(matrix.fromArray(ref.matrix));
    }
    out.union(piece);
    any = true;
  }
  return any ? out : null;
}

export function resetChronicleOrbitMemory(): void {
  slots.clear();
}
