import * as THREE from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";

/** Vault / Chronicle display mesh orbit: readable model on a cooler studio ground. */
export const CHRONICLE_ORBIT_VIEW = {
  bg: "#a3abb6",
  mesh: "#525a64",
  meshRoughness: 0.52,
  meshMetalness: 0.07,
} as const;

export function fitChronicleOrbitLights(scene: THREE.Scene, span: number): void {
  scene.add(new THREE.AmbientLight("#eef1f5", 0.38));
  const key = new THREE.DirectionalLight("#ffffff", 1.42);
  key.position.set(span * 0.85, span * 1.15, span * 0.7);
  scene.add(key);
  const fill = new THREE.DirectionalLight("#c8d4e4", 0.52);
  fill.position.set(-span * 0.7, span * 0.28, -span * 0.55);
  scene.add(fill);
  const rim = new THREE.DirectionalLight("#ffffff", 0.48);
  rim.position.set(span * 0.15, span * 0.75, span * 1.05);
  scene.add(rim);
}

export function configureChronicleOrbitControls(controls: OrbitControls, span: number): void {
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.052;
  controls.rotateSpeed = 0.68;
  controls.zoomSpeed = 0.82;
  controls.enableZoom = true;
  controls.minDistance = span * 0.38;
  controls.maxDistance = span * 4.2;
  controls.minPolarAngle = 0;
  controls.maxPolarAngle = Math.PI;
  controls.target.set(0, 0, 0);
}

export function createChronicleOrbitRenderer(host: HTMLElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  host.appendChild(renderer.domElement);
  return renderer;
}

/** Standard CAD looks. Y is up, matching the orbit camera. */
export type ChronicleOrbitViewName = "perspective" | "top" | "front" | "back" | "right";

export const CHRONICLE_ORBIT_VIEWS: { id: ChronicleOrbitViewName; label: string }[] = [
  { id: "perspective", label: "Perspective" },
  { id: "top", label: "Top" },
  { id: "front", label: "Front" },
  { id: "back", label: "Back" },
  { id: "right", label: "Right" },
];

export function chronicleOrbitViewPose(
  name: ChronicleOrbitViewName,
  span: number,
): { position: [number, number, number]; up: [number, number, number] } {
  const d = span * 1.45;
  switch (name) {
    case "top":
      // Just off the pole so OrbitControls can keep Y up without flipping.
      return { position: [0, d, span * 0.04], up: [0, 1, 0] };
    case "front":
      return { position: [0, 0, d], up: [0, 1, 0] };
    case "back":
      return { position: [0, 0, -d], up: [0, 1, 0] };
    case "right":
      return { position: [d, 0, 0], up: [0, 1, 0] };
    default:
      return { position: [span * 0.72, span * 0.48, span * 0.86], up: [0, 1, 0] };
  }
}

export function applyChronicleOrbitView(
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  span: number,
  name: ChronicleOrbitViewName,
): void {
  const pose = chronicleOrbitViewPose(name, span);
  camera.up.set(pose.up[0], pose.up[1], pose.up[2]);
  camera.position.set(pose.position[0], pose.position[1], pose.position[2]);
  controls.target.set(0, 0, 0);
  camera.lookAt(0, 0, 0);
  controls.update();
}
