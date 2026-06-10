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
  rearTyreNear: new THREE.Vector3(-0.18, 0.42, 0.04),
  rearTyreFar: new THREE.Vector3(-0.18, -0.42, 0.04),
  frontTyreNear: new THREE.Vector3(0.18, 0.42, 0.04),
  frontTyreFar: new THREE.Vector3(0.18, -0.42, 0.04),
  door: new THREE.Vector3(0, -0.48, 0.08),
  chassis: new THREE.Vector3(0, -0.22, 0.06),
  hood: new THREE.Vector3(0.52, 0, 0.1),
  rearQuarter: new THREE.Vector3(-0.55, 0, 0.08),
  glass: new THREE.Vector3(0, 0.18, 0.28),
  sill: new THREE.Vector3(0, -0.28, -0.06),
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

/**
 * Wheel from side-profile ellipse (rx, ry) — torus matches sketch wheel outline.
 * Revolves tire cross-section around axle (Y axis).
 */
export function createWheelMesh(): THREE.Group {
  const group = new THREE.Group();
  const tread = WHEEL_RY * 0.38;
  const tire = new THREE.TorusGeometry(WHEEL_RX, tread, 20, 48);
  const rim = new THREE.TorusGeometry(WHEEL_RX * 0.68, tread * 0.55, 14, 36);
  const hub = new THREE.CylinderGeometry(WHEEL_RX * 0.22, WHEEL_RX * 0.22, tread * 2.2, 20);

  const tireMesh = new THREE.Mesh(tire, new THREE.MeshStandardMaterial({ color: 0x141820, metalness: 0.3, roughness: 0.88 }));
  tireMesh.rotation.x = Math.PI / 2;
  const rimMesh = new THREE.Mesh(rim, new THREE.MeshStandardMaterial({ color: 0xb0bcc8, metalness: 0.85, roughness: 0.14 }));
  rimMesh.rotation.x = Math.PI / 2;
  const hubMesh = new THREE.Mesh(hub, new THREE.MeshStandardMaterial({ color: 0xe8eef4, metalness: 0.92, roughness: 0.1 }));
  hubMesh.rotation.z = Math.PI / 2;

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
