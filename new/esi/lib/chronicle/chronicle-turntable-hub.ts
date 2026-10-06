import * as THREE from "three";
import { enableChronicleShade } from "@/lib/chronicle/chronicle-orbit-shade";

/**
 * One WebGL context draws every turntable on the page. Browsers cap live contexts
 * at about sixteen, and a Verse feed can hold dozens of vault faces.
 */
export type ChronicleTurntableEntry = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  /** Advance the motion. Return false to hold still (reduced motion). */
  tick: (seconds: number) => boolean;
  onFirstDraw?: () => void;
  visible: boolean;
  drawn: boolean;
};

const MAX_DPR = 1.5;

let renderer: THREE.WebGLRenderer | null = null;
let rendererFailed = false;
let bufferW = 0;
let bufferH = 0;
let raf = 0;
let lastTime = 0;
const entries = new Set<ChronicleTurntableEntry>();

function ensureRenderer(): THREE.WebGLRenderer | null {
  if (renderer || rendererFailed) return renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" });
    renderer.setPixelRatio(1);
    enableChronicleShade(renderer);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
  } catch {
    rendererFailed = true;
    renderer = null;
  }
  return renderer;
}

export function chronicleTurntableSupported(): boolean {
  return typeof window !== "undefined" && ensureRenderer() !== null;
}

function draw(gl: THREE.WebGLRenderer, entry: ChronicleTurntableEntry, seconds: number): void {
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  const w = Math.max(1, Math.round(entry.canvas.clientWidth * dpr));
  const h = Math.max(1, Math.round(entry.canvas.clientHeight * dpr));
  const moved = entry.tick(seconds);
  if (!moved && entry.drawn && entry.canvas.width === w && entry.canvas.height === h) return;
  if (entry.canvas.width !== w) entry.canvas.width = w;
  if (entry.canvas.height !== h) entry.canvas.height = h;
  if (w > bufferW || h > bufferH) {
    bufferW = Math.max(bufferW, w);
    bufferH = Math.max(bufferH, h);
    gl.setSize(bufferW, bufferH, false);
  }
  gl.setViewport(0, 0, w, h);
  gl.setScissor(0, 0, w, h);
  gl.setScissorTest(true);
  entry.camera.aspect = w / h;
  entry.camera.updateProjectionMatrix();
  gl.render(entry.scene, entry.camera);
  const ctx = entry.canvas.getContext("2d");
  if (!ctx) return;
  ctx.drawImage(gl.domElement, 0, bufferH - h, w, h, 0, 0, w, h);
  if (!entry.drawn) {
    entry.drawn = true;
    entry.onFirstDraw?.();
  }
}

function loop(now: number): void {
  raf = 0;
  const gl = ensureRenderer();
  if (!gl) return;
  const seconds = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : 0;
  lastTime = now;
  let any = false;
  for (const entry of entries) {
    if (!entry.visible) continue;
    any = true;
    draw(gl, entry, seconds);
  }
  if (any) raf = requestAnimationFrame(loop);
  else lastTime = 0;
}

function wake(): void {
  if (!raf && typeof window !== "undefined") raf = requestAnimationFrame(loop);
}

export function registerChronicleTurntable(entry: ChronicleTurntableEntry): () => void {
  entries.add(entry);
  wake();
  return () => {
    entries.delete(entry);
  };
}

export function setChronicleTurntableVisible(entry: ChronicleTurntableEntry, visible: boolean): void {
  entry.visible = visible;
  if (visible) wake();
}
