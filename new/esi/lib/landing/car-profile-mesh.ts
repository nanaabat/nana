/**
 * Mesh computations — 2D sketch SVG paths → 3D geometry (SVGLoader + ExtrudeGeometry).
 * @see https://threejs.org/docs/#api/en/geometries/ExtrudeGeometry
 */
import * as THREE from "three";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import {
  CAR_BODY_D,
  CAR_DOOR_D,
  CAR_GLASS_D,
  CAR_HOOD_D,
  CAR_REAR_QUARTER_D,
  CAR_SILL_D,
} from "@/lib/landing/car-side-profile";
import {
  CAR_BODY_WIDTH,
  WHEEL_RX,
  WHEEL_RY,
  profileLocalToXZ,
  profileLocalToWorld3D,
  pathToFeatureShape,
  profileSideBounds,
} from "@/lib/landing/car-profile-unified";
import type { FeatureId } from "@/lib/landing/car-features";

const TYRE_FEATURES = ["rearTyreNear", "rearTyreFar", "frontTyreNear", "frontTyreFar"] as const;

export const FEATURE_SVG: Record<
  Exclude<FeatureId, (typeof TYRE_FEATURES)[number] | "lights">,
  string
> = {
  door: CAR_DOOR_D,
  chassis: CAR_BODY_D,
  hood: CAR_HOOD_D,
  rearQuarter: CAR_REAR_QUARTER_D,
  glass: CAR_GLASS_D,
  sill: CAR_SILL_D,
};

/** Extrusion depth per panel (fraction of body width). */
export const FEATURE_DEPTH: Record<keyof typeof FEATURE_SVG, number> = {
  door: 1,
  chassis: 1,
  hood: 0.94,
  rearQuarter: 0.92,
  glass: 0.82,
  sill: 0.48,
};

/** Slide-in vector when attaching each part (world units). */
export const ATTACH_OFFSET: Record<FeatureId, THREE.Vector3> = {
  rearTyreNear: new THREE.Vector3(0, 0.08, 0),
  rearTyreFar: new THREE.Vector3(0, -0.08, 0),
  frontTyreNear: new THREE.Vector3(0, 0.08, 0),
  frontTyreFar: new THREE.Vector3(0, -0.08, 0),
  door: new THREE.Vector3(0, 0, 0.02),
  chassis: new THREE.Vector3(0, 0, 0.02),
  hood: new THREE.Vector3(0, 0, 0.02),
  rearQuarter: new THREE.Vector3(0, 0, 0.02),
  glass: new THREE.Vector3(0, 0, 0.04),
  sill: new THREE.Vector3(0, 0, 0),
  lights: new THREE.Vector3(0, 0, 0),
};

function ease(t: number) {
  return t * t * (3 - 2 * t);
}

export function attachSlide(feature: FeatureId, t: number): THREE.Vector3 {
  const e = 1 - ease(t);
  return ATTACH_OFFSET[feature].clone().multiplyScalar(e);
}

/** Rotate extrude (XY plane, depth +Z) → depth along world Y, ground at Z=0. */
export function finalizeProfileExtrude(geo: THREE.BufferGeometry, depth: number) {
  geo.rotateX(Math.PI / 2);
  geo.translate(0, depth / 2, 0);
  geo.computeVertexNormals();
  return geo;
}

export function extrudeSketchPath(
  pathD: string,
  depth: number,
  bevel = 0.025,
  glass = false,
): THREE.ExtrudeGeometry {
  const d = Math.max(0.001, depth);
  const shape = pathToFeatureShape(pathD);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: !glass && bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.82,
    bevelSegments: 3,
    curveSegments: 36,
    steps: 1,
  });
  return finalizeProfileExtrude(geo, d) as THREE.ExtrudeGeometry;
}

export function createPanelMesh(
  feature: Exclude<FeatureId, (typeof TYRE_FEATURES)[number] | "lights">,
  bevel = 0.028,
): THREE.ExtrudeGeometry {
  const depth = CAR_BODY_WIDTH * FEATURE_DEPTH[feature];
  return extrudeSketchPath(FEATURE_SVG[feature], depth, feature === "glass" || feature === "sill" ? 0 : bevel, feature === "glass");
}

const BOUNDS = profileSideBounds();

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** Rotate XY-extrude → depth along Y, then centre Y exactly via bounding box. */
function finalizeCenteredY(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.rotateX(Math.PI / 2);
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  geo.translate(0, -(bb.min.y + bb.max.y) / 2, 0);
  return geo;
}

/**
 * Sculpt a straight extrude into a believable car volume:
 *  - greenhouse pinches narrower than the body (roof tuck)
 *  - sides tuck slightly at the sill
 *  - nose & tail round off
 * Pure vertex math on the SAME 2D profile → real 3D body, no assets.
 */
function sculptBody(geo: THREE.BufferGeometry, opts: { roofTuck: number; endRound: number; sillTuck: number }) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const dx = Math.max(1e-6, BOUNDS.maxX - BOUNDS.minX);
  const dz = Math.max(1e-6, BOUNDS.maxZ - BOUNDS.minZ);

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const xr = (x - BOUNDS.minX) / dx;
    const zr = (z - BOUNDS.minZ) / dz;

    const roof = 1 - opts.roofTuck * smoothstep(0.56, 1.0, zr);
    const sill = 1 - opts.sillTuck * (1 - smoothstep(0.0, 0.16, zr));
    const ends = 1 - opts.endRound * ((1 - smoothstep(0.0, 0.18, xr)) + smoothstep(0.82, 1.0, xr));
    const f = Math.max(0.18, roof * sill * ends);

    pos.setY(i, y * f);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

/** The hero body — single side profile sculpted into a rounded 3D shell. */
export function createBodyShell(): THREE.BufferGeometry {
  const depth = CAR_BODY_WIDTH;
  const shape = pathToFeatureShape(CAR_BODY_D);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.16,
    bevelSize: depth * 0.14,
    bevelSegments: 5,
    curveSegments: 56,
    steps: 1,
  });
  finalizeCenteredY(geo);
  sculptBody(geo, { roofTuck: 0.34, endRound: 0.34, sillTuck: 0.12 });
  return geo;
}

/** Greenhouse glass — narrower, tucked under the roofline. */
export function createGlassShell(): THREE.BufferGeometry {
  const depth = CAR_BODY_WIDTH * 0.9;
  const shape = pathToFeatureShape(CAR_GLASS_D);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.1,
    bevelSize: depth * 0.08,
    bevelSegments: 3,
    curveSegments: 40,
    steps: 1,
  });
  finalizeCenteredY(geo);
  sculptBody(geo, { roofTuck: 0.22, endRound: 0.18, sillTuck: 0 });
  return geo;
}

/** Full tyre thickness (depth along Y) at scale 1. */
export const WHEEL_THICKNESS = WHEEL_RX * 1.05;

/**
 * Wheel as a cylinder whose side silhouette is the drawn ellipse (rx in X).
 * Cylinder axis is along Y (the depth axis), so it sits flat to the side
 * profile. The caller squashes Z by ry/rx so the silhouette matches the
 * sketched ellipse exactly — a seamless 2D → 3D replacement.
 */
export function createWheelMesh(): THREE.Group {
  const group = new THREE.Group();
  const tire = new THREE.CylinderGeometry(WHEEL_RX, WHEEL_RX, WHEEL_THICKNESS, 44);
  const rim = new THREE.CylinderGeometry(WHEEL_RX * 0.52, WHEEL_RX * 0.52, WHEEL_THICKNESS * 1.04, 30);
  const hub = new THREE.CylinderGeometry(WHEEL_RX * 0.16, WHEEL_RX * 0.16, WHEEL_THICKNESS * 1.08, 18);

  const tireMesh = new THREE.Mesh(
    tire,
    new THREE.MeshStandardMaterial({ color: 0x12161d, metalness: 0.2, roughness: 0.85 }),
  );
  const rimMesh = new THREE.Mesh(
    rim,
    new THREE.MeshStandardMaterial({ color: 0xc2ccd8, metalness: 0.85, roughness: 0.2 }),
  );
  const hubMesh = new THREE.Mesh(
    hub,
    new THREE.MeshStandardMaterial({ color: 0xe8eef4, metalness: 0.92, roughness: 0.12 }),
  );

  group.add(tireMesh, rimMesh, hubMesh);
  return group;
}

/** Centroid of sketch path in world XZ — used for highlight lines. */
export function pathCentroidXZ(pathD: string): THREE.Vector3 {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg"><path d="${pathD}"/></svg>`;
  const data = new SVGLoader().parse(svg);
  if (!data.paths[0]) return new THREE.Vector3();
  const shapes = SVGLoader.createShapes(data.paths[0]);
  const pts = shapes[0]?.getPoints(40) ?? [];
  let sx = 0;
  let sz = 0;
  pts.forEach((p) => {
    const { x, z } = profileLocalToXZ(p.x, p.y);
    sx += x;
    sz += z;
  });
  const n = Math.max(pts.length, 1);
  return new THREE.Vector3(sx / n, 0.03, sz / n);
}

export function featureOutline(pathD: string): THREE.Vector3[] {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg"><path d="${pathD}"/></svg>`;
  const data = new SVGLoader().parse(svg);
  if (!data.paths[0]) return [];
  const shapes = SVGLoader.createShapes(data.paths[0]);
  const pts = shapes[0]?.getPoints(48) ?? [];
  const ring = pts.map((p) => profileLocalToWorld3D(p.x, p.y, 0.04));
  ring.push(ring[0]?.clone());
  return ring;
}
