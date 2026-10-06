import * as THREE from "three";
import {
  armChronicleKeyShadow,
  chronicleHemisphere,
  enableChronicleShade,
} from "@/lib/chronicle/chronicle-orbit-shade";

/**
 * Vault / Chronicle display mesh orbit.
 * Meshes arrive in the same frame as Rhino and Blender: Z up, X right, Y forward.
 * Translation matrices are column-major (indices 12-14), which matches Three.js.
 */
export const CHRONICLE_ORBIT_VIEW = {
  bg: "#a3abb6",
  mesh: "#525a64",
  meshRoughness: 0.52,
  meshMetalness: 0.07,
} as const;

/** Fraction of a full turn for a drag that crosses the viewport height. */
const TURNS_PER_HEIGHT = 0.62;
/** Blender's Smooth View is about a quarter second. Named looks ease in that window. */
const VIEW_EASE_MS = 260;

const _look = new THREE.Vector3();
const _up = new THREE.Vector3();
const _offset = new THREE.Vector3();
const _q = new THREE.Quaternion();

export function fitChronicleOrbitLights(scene: THREE.Scene, span: number): void {
  for (const child of [...scene.children]) {
    if (!child.userData.chronicleOrbitLight) continue;
    const light = child as THREE.DirectionalLight;
    light.shadow?.map?.dispose();
    scene.remove(child);
  }
  const add = (light: THREE.Light) => {
    light.userData.chronicleOrbitLight = true;
    scene.add(light);
  };
  add(new THREE.AmbientLight("#eef1f5", 0.22));
  add(chronicleHemisphere(0.55));
  const key = new THREE.DirectionalLight("#ffffff", 1.65);
  key.position.set(span * 0.62, -span * 0.42, span * 1.35);
  armChronicleKeyShadow(key, span);
  add(key);
  const fill = new THREE.DirectionalLight("#c8d4e4", 0.34);
  fill.position.set(-span * 0.7, span * 0.45, span * 0.28);
  add(fill);
  const rim = new THREE.DirectionalLight("#ffffff", 0.36);
  rim.position.set(span * 0.15, -span * 0.95, span * 0.45);
  add(rim);
}

export function createChronicleOrbitRenderer(host: HTMLElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  enableChronicleShade(renderer);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.domElement.style.touchAction = "none";
  host.appendChild(renderer.domElement);
  return renderer;
}

/**
 * Standard looks shared by Rhino, AutoCAD, and Revit. Z is up.
 * Each ortho view places the camera on that side, looking at the origin, with Z up
 * except Top, where screen-up is world Y so the plan reads X right and Y up.
 */
export type ChronicleOrbitViewName =
  | "perspective"
  | "top"
  | "front"
  | "back"
  | "left"
  | "right";

export const CHRONICLE_ORBIT_VIEWS: { id: ChronicleOrbitViewName; label: string }[] = [
  { id: "perspective", label: "Perspective" },
  { id: "top", label: "Top" },
  { id: "front", label: "Front" },
  { id: "back", label: "Back" },
  { id: "left", label: "Left" },
  { id: "right", label: "Right" },
];

export function chronicleOrbitViewPose(
  name: ChronicleOrbitViewName,
  span: number,
): { position: [number, number, number]; up: [number, number, number] } {
  const d = span * 1.45;
  switch (name) {
    case "top":
      return { position: [0, 0, d], up: [0, 1, 0] };
    case "front":
      return { position: [0, -d, 0], up: [0, 0, 1] };
    case "back":
      return { position: [0, d, 0], up: [0, 0, 1] };
    case "left":
      return { position: [-d, 0, 0], up: [0, 0, 1] };
    case "right":
      return { position: [d, 0, 0], up: [0, 0, 1] };
    default:
      return { position: [span * 0.72, -span * 0.86, span * 0.55], up: [0, 0, 1] };
  }
}

export function applyChronicleOrbitView(
  camera: THREE.PerspectiveCamera,
  span: number,
  name: ChronicleOrbitViewName,
): void {
  const pose = chronicleOrbitViewPose(name, span);
  camera.up.set(pose.up[0], pose.up[1], pose.up[2]);
  camera.position.set(pose.position[0], pose.position[1], pose.position[2]);
  camera.lookAt(0, 0, 0);
}

export type ChronicleOrbitPose = {
  /** Unit vector from the target (origin) to the camera. */
  direction: [number, number, number];
  up: [number, number, number];
  /** Camera distance divided by the model span, so a new seal keeps the same framing. */
  distanceFactor: number;
};

/**
 * Screen-axis trackball, the same idea as Rhino's "rotate relative to view"
 * and Blender's Trackball. Each drag is a quaternion on the current view axes,
 * so the orbit stays continuous over the top. Turntable orbits store a polar
 * angle and flip 180 degrees at that pole.
 * The model stays centered on the origin. Horizontal drag yaws around the
 * screen's up. Vertical drag pitches around the screen's right.
 */
export function chronicleTrackballStep(
  camera: THREE.PerspectiveCamera,
  dx: number,
  dy: number,
  radiansPerPixel: number,
): void {
  if (dx === 0 && dy === 0) return;
  _offset.copy(camera.position);
  if (_offset.lengthSq() < 1e-12) return;

  _up.set(0, 1, 0).applyQuaternion(camera.quaternion);
  _look.copy(_offset).negate().normalize();
  const right = new THREE.Vector3().crossVectors(_look, _up);
  if (right.lengthSq() < 1e-10) return;
  right.normalize();
  const screenUp = new THREE.Vector3().crossVectors(right, _look).normalize();

  const yaw = new THREE.Quaternion().setFromAxisAngle(screenUp, -dx * radiansPerPixel);
  const pitch = new THREE.Quaternion().setFromAxisAngle(right, -dy * radiansPerPixel);
  const turn = yaw.multiply(pitch);

  _offset.applyQuaternion(turn);
  screenUp.applyQuaternion(turn);
  const radial = _offset.clone().normalize();
  screenUp.addScaledVector(radial, -screenUp.dot(radial));
  if (screenUp.lengthSq() < 1e-10) return;
  screenUp.normalize();

  camera.up.copy(screenUp);
  camera.position.copy(_offset);
  camera.lookAt(0, 0, 0);
}

type ViewAnim = {
  fromQ: THREE.Quaternion;
  toQ: THREE.Quaternion;
  fromDist: number;
  toDist: number;
  t0: number;
};

export type ChronicleCadOrbit = {
  readonly span: number;
  setSpan: (span: number) => void;
  update: () => void;
  dispose: () => void;
  applyView: (name: ChronicleOrbitViewName, animate?: boolean) => void;
  pose: () => ChronicleOrbitPose;
  restore: (pose: ChronicleOrbitPose) => void;
};

export function createChronicleCadOrbit(
  camera: THREE.PerspectiveCamera,
  element: HTMLElement,
  opts?: { onManipulate?: () => void },
): ChronicleCadOrbit {
  let span = 1;
  let minD = 0.38;
  let maxD = 4.2;
  let anim: ViewAnim | null = null;
  let pointerId: number | null = null;
  let lastX = 0;
  let lastY = 0;

  const limits = () => {
    minD = span * 0.38;
    maxD = span * 4.2;
  };

  const setDistance = (dist: number) => {
    const clamped = Math.min(maxD, Math.max(minD, dist));
    _offset.copy(camera.position);
    if (_offset.lengthSq() < 1e-8) _offset.set(0, -1, 0.45);
    _offset.setLength(clamped);
    _up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    camera.up.copy(_up);
    camera.position.copy(_offset);
    camera.lookAt(0, 0, 0);
  };

  const pose = (): ChronicleOrbitPose => {
    _offset.copy(camera.position);
    const dist = _offset.length() || 1;
    _offset.multiplyScalar(1 / dist);
    _up.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
    return {
      direction: [_offset.x, _offset.y, _offset.z],
      up: [_up.x, _up.y, _up.z],
      distanceFactor: dist / span,
    };
  };

  const restore = (saved: ChronicleOrbitPose) => {
    anim = null;
    const dir = new THREE.Vector3(saved.direction[0], saved.direction[1], saved.direction[2]);
    if (dir.lengthSq() < 1e-8) return;
    dir.normalize();
    const up = new THREE.Vector3(saved.up[0], saved.up[1], saved.up[2]);
    if (up.lengthSq() < 1e-8) up.set(0, 0, 1);
    up.normalize();
    up.addScaledVector(dir, -up.dot(dir));
    if (up.lengthSq() < 1e-8) up.set(0, 1, 0);
    up.normalize();
    const dist = Math.min(maxD, Math.max(minD, (saved.distanceFactor || 1.2) * span));
    camera.up.copy(up);
    camera.position.copy(dir.multiplyScalar(dist));
    camera.lookAt(0, 0, 0);
  };

  const applyView = (name: ChronicleOrbitViewName, animate = true) => {
    const view = chronicleOrbitViewPose(name, span);
    const scratch = new THREE.PerspectiveCamera();
    scratch.up.set(view.up[0], view.up[1], view.up[2]);
    scratch.position.set(view.position[0], view.position[1], view.position[2]);
    scratch.lookAt(0, 0, 0);
    if (!animate) {
      anim = null;
      camera.position.copy(scratch.position);
      camera.up.copy(scratch.up);
      camera.quaternion.copy(scratch.quaternion);
      return;
    }
    anim = {
      fromQ: camera.quaternion.clone(),
      toQ: scratch.quaternion.clone(),
      fromDist: camera.position.length() || scratch.position.length(),
      toDist: scratch.position.length(),
      t0: performance.now(),
    };
  };

  const update = () => {
    if (!anim) return;
    const u = Math.min(1, (performance.now() - anim.t0) / VIEW_EASE_MS);
    const t = 1 - (1 - u) ** 3;
    _q.slerpQuaternions(anim.fromQ, anim.toQ, t);
    camera.quaternion.copy(_q);
    const dist = anim.fromDist + (anim.toDist - anim.fromDist) * t;
    _look.set(0, 0, -1).applyQuaternion(camera.quaternion);
    camera.position.copy(_look).multiplyScalar(-dist);
    camera.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    if (u >= 1) anim = null;
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    pointerId = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
    anim = null;
    element.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent) => {
    if (pointerId === null || event.pointerId !== pointerId) return;
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    if (dx === 0 && dy === 0) return;
    const height = element.clientHeight || 1;
    chronicleTrackballStep(camera, dx, dy, (2 * Math.PI * TURNS_PER_HEIGHT) / height);
    opts?.onManipulate?.();
  };

  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    pointerId = null;
    if (element.hasPointerCapture(event.pointerId)) {
      element.releasePointerCapture(event.pointerId);
    }
  };

  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    anim = null;
    let dy = event.deltaY;
    if (event.deltaMode === 1) dy *= 16;
    else if (event.deltaMode === 2) dy *= element.clientHeight || 1;
    setDistance(camera.position.length() * Math.exp(dy * 0.0014));
    opts?.onManipulate?.();
  };

  element.addEventListener("pointerdown", onPointerDown);
  element.addEventListener("pointermove", onPointerMove);
  element.addEventListener("pointerup", onPointerUp);
  element.addEventListener("pointercancel", onPointerUp);
  element.addEventListener("wheel", onWheel, { passive: false });

  return {
    get span() {
      return span;
    },
    setSpan(next: number) {
      span = next > 0 ? next : 1;
      limits();
      camera.near = span / 100;
      camera.far = span * 20;
      camera.updateProjectionMatrix();
      const dist = camera.position.length();
      if (dist > 0 && (dist < minD || dist > maxD)) setDistance(dist);
    },
    update,
    dispose() {
      pointerId = null;
      anim = null;
      element.removeEventListener("pointerdown", onPointerDown);
      element.removeEventListener("pointermove", onPointerMove);
      element.removeEventListener("pointerup", onPointerUp);
      element.removeEventListener("pointercancel", onPointerUp);
      element.removeEventListener("wheel", onWheel);
    },
    applyView,
    pose,
    restore,
  };
}
