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
  controls.minPolarAngle = 0.08;
  controls.maxPolarAngle = Math.PI - 0.08;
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

function axisLabelSprite(text: string, color: string, position: THREE.Vector3, scale: number): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = color;
    ctx.font = "600 40px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 32, 34);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map,
    depthTest: false,
    transparent: true,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.position.copy(position);
  sprite.scale.set(scale, scale, 1);
  sprite.renderOrder = 12;
  return sprite;
}

/** World X (red), Y (green), Z (blue) at the centered model origin. */
export function attachChronicleWorldAxes(scene: THREE.Scene, span: number): () => void {
  const len = Math.max(span * 0.2, 0.05);
  const axes = new THREE.AxesHelper(len);
  axes.renderOrder = 10;
  scene.add(axes);

  const labelScale = len * 0.22;
  const pad = len * 1.08;
  const labels = [
    axisLabelSprite("X", "#e05252", new THREE.Vector3(pad, 0, 0), labelScale),
    axisLabelSprite("Y", "#45b06a", new THREE.Vector3(0, pad, 0), labelScale),
    axisLabelSprite("Z", "#4a8fd4", new THREE.Vector3(0, 0, pad), labelScale),
  ];
  for (const label of labels) scene.add(label);

  return () => {
    scene.remove(axes);
    axes.geometry.dispose();
    const axisMat = axes.material;
    if (Array.isArray(axisMat)) axisMat.forEach((m) => m.dispose());
    else axisMat.dispose();
    for (const label of labels) {
      scene.remove(label);
      label.material.map?.dispose();
      label.material.dispose();
    }
  };
}
