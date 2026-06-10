/**
 * Single source of truth — 2D sketch SVG paths → 3D extrude shapes.
 * Same CAR_BODY_D side profile drives both beats.
 */
import * as THREE from "three";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import {
  CAD_SKETCH_ORIGIN,
  CAR_BODY_D,
  CAR_FRONT_WHEEL,
  CAR_GLASS_D,
  CAR_GROUND_D,
  CAR_REAR_WHEEL,
  CAR_SIDE_WHEEL_RX,
  CAR_SIDE_WHEEL_RY,
} from "@/lib/landing/car-side-profile";

/** Wheelbase center + ground — locks 2D sketch frame to 3D world. */
export const PROFILE_CENTER_X = (CAR_REAR_WHEEL.x + CAR_FRONT_WHEEL.x) / 2;
export const PROFILE_GROUND_Y = CAR_REAR_WHEEL.y;

/** SVG local units → metres-scale 3D (wheel rx 40 → 0.27). */
export const PROFILE_SCALE = 0.27 / CAR_SIDE_WHEEL_RX;

export const CAR_BODY_WIDTH = 210 * PROFILE_SCALE;

/** Sketch SVG viewBox — 3D camera framed to match. */
export const SKETCH_VIEWBOX = { x: 340, y: 230, w: 520, h: 190 } as const;

export function parsePathPoints(d: string = CAR_BODY_D, segments = 56): THREE.Vector2[] {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`;
  const data = new SVGLoader().parse(svg);
  if (!data.paths[0]) return [];
  const shapes = SVGLoader.createShapes(data.paths[0]);
  if (!shapes[0]) return [];
  return shapes[0].getPoints(segments);
}

/** SVG local (x, y↓) → 3D side profile (X length, Z height). */
export function profileLocalToXZ(lx: number, ly: number): { x: number; z: number } {
  return {
    x: (lx - PROFILE_CENTER_X) * PROFILE_SCALE,
    z: (PROFILE_GROUND_Y - ly) * PROFILE_SCALE,
  };
}

export function profileLocalToWorld3D(lx: number, ly: number, y = 0.02): THREE.Vector3 {
  const { x, z } = profileLocalToXZ(lx, ly);
  return new THREE.Vector3(x, y, z);
}

/** SVGLoader.createShapes → XZ profile shape for ExtrudeGeometry (depth along Y). */
function pathToShape(d: string, segments = 64): THREE.Shape {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`;
  const data = new SVGLoader().parse(svg);
  const shapes = data.paths[0] ? SVGLoader.createShapes(data.paths[0]) : [];
  const src = shapes[0];
  const shape = new THREE.Shape();
  if (!src) return shape;

  src.getPoints(segments).forEach((p, i) => {
    const { x, z } = profileLocalToXZ(p.x, p.y);
    if (i === 0) shape.moveTo(x, z);
    else shape.lineTo(x, z);
  });
  shape.closePath();
  return shape;
}

export function pathToFeatureShape(d: string): THREE.Shape {
  return pathToShape(d);
}

export function carBodyShape(): THREE.Shape {
  return pathToShape(CAR_BODY_D);
}

export function carGlassShape(): THREE.Shape {
  return pathToShape(CAR_GLASS_D);
}

export function bodyProfileLine(): THREE.Vector3[] {
  const pts = parsePathPoints(CAR_BODY_D);
  const ring = pts.map((p) => profileLocalToWorld3D(p.x, p.y));
  ring.push(ring[0].clone());
  return ring;
}

export function glassProfileLine(): THREE.Vector3[] {
  const pts = parsePathPoints(CAR_GLASS_D);
  const ring = pts.map((p) => profileLocalToWorld3D(p.x, p.y, 0.03));
  ring.push(ring[0].clone());
  return ring;
}

export function groundProfileLine(): [THREE.Vector3, THREE.Vector3] {
  const pts = parsePathPoints(CAR_GROUND_D, 4);
  if (pts.length < 2) {
    return [
      profileLocalToWorld3D(102, 202),
      profileLocalToWorld3D(748, 202),
    ];
  }
  return [profileLocalToWorld3D(pts[0].x, pts[0].y), profileLocalToWorld3D(pts[pts.length - 1].x, pts[pts.length - 1].y)];
}

export const WHEEL_CENTERS_3D = [CAR_REAR_WHEEL, CAR_FRONT_WHEEL].map((w) => {
  const { x, z } = profileLocalToXZ(w.x, w.y);
  return { x, z };
});

/** Near / far tyre offsets along extrusion depth (world Y). */
export const WHEEL_Y_OFFSET = CAR_BODY_WIDTH * 0.48;

export type WheelSlotId = "rearTyreNear" | "rearTyreFar" | "frontTyreNear" | "frontTyreFar";

export const WHEEL_SLOTS: { id: WheelSlotId; axle: 0 | 1; y: number }[] = [
  { id: "rearTyreNear", axle: 0, y: WHEEL_Y_OFFSET },
  { id: "rearTyreFar", axle: 0, y: -WHEEL_Y_OFFSET },
  { id: "frontTyreNear", axle: 1, y: WHEEL_Y_OFFSET },
  { id: "frontTyreFar", axle: 1, y: -WHEEL_Y_OFFSET },
];

export const WHEEL_RX = CAR_SIDE_WHEEL_RX * PROFILE_SCALE;
export const WHEEL_RY = CAR_SIDE_WHEEL_RY * PROFILE_SCALE;

/** Profile centroid for camera aim (world XZ). */
export function profileLookTarget(): THREE.Vector3 {
  const pts = parsePathPoints(CAR_BODY_D);
  let sx = 0;
  let sz = 0;
  pts.forEach((p) => {
    const { x, z } = profileLocalToXZ(p.x, p.y);
    sx += x;
    sz += z;
  });
  const n = Math.max(pts.length, 1);
  return new THREE.Vector3(sx / n, 0, sz / n + WHEEL_RY);
}

/** Match sketch stage layout in world units. */
export function sketchStageAspect(): number {
  return SKETCH_VIEWBOX.w / SKETCH_VIEWBOX.h;
}

export function profileSideBounds() {
  const pts = parsePathPoints(CAR_BODY_D);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  pts.forEach((p) => {
    const { x, z } = profileLocalToXZ(p.x, p.y);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  });

  [CAR_REAR_WHEEL, CAR_FRONT_WHEEL].forEach((w) => {
    const { x, z } = profileLocalToXZ(w.x, w.y);
    minX = Math.min(minX, x - WHEEL_RX);
    maxX = Math.max(maxX, x + WHEEL_RX);
    minZ = Math.min(minZ, z - WHEEL_RY);
    maxZ = Math.max(maxZ, z + WHEEL_RY);
  });

  const [g0, g1] = (() => {
    const gpts = parsePathPoints(CAR_GROUND_D, 4);
    if (gpts.length < 2) return [{ x: -2.1, z: 0 }, { x: 2.3, z: 0 }];
    return [profileLocalToXZ(gpts[0].x, gpts[0].y), profileLocalToXZ(gpts[gpts.length - 1].x, gpts[gpts.length - 1].y)];
  })();

  minX = Math.min(minX, g0.x, g1.x);
  maxX = Math.max(maxX, g0.x, g1.x);
  minZ = Math.min(minZ, 0);

  return { minX, maxX, minZ, maxZ };
}

/** Perspective distance so the side profile fills the sketch stage frame. */
export function sideCameraDistance(viewAspect: number, fovDeg = 22, padding = 0.1): number {
  const b = profileSideBounds();
  const w = (b.maxX - b.minX) * (1 + padding);
  const h = (b.maxZ - b.minZ) * (1 + padding);
  const vFov = (fovDeg * Math.PI) / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * viewAspect);
  return Math.max(h / (2 * Math.tan(vFov / 2)), w / (2 * Math.tan(hFov / 2)));
}

export { CAD_SKETCH_ORIGIN, CAR_BODY_D, CAR_GLASS_D };
