"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { VaultFaceMedia } from "@/components/projects/VaultFaceMedia";
import { useInView, usePublicVaultFrames } from "@/components/chronicle/usePublicVaultFrames";
import { loadChronicleMesh } from "@/lib/chronicle/chronicle-mesh-cache";
import {
  addChronicleCreases,
  chronicleContactGround,
  chronicleEdgeMaterial,
  prepareChronicleSurface,
} from "@/lib/chronicle/chronicle-orbit-shade";
import {
  CHRONICLE_ORBIT_VIEW,
  chronicleOrbitViewPose,
  fitChronicleOrbitLights,
} from "@/lib/chronicle/chronicle-orbit-rig";
import {
  CHRONICLE_FRAMING_ASPECT,
  CHRONICLE_TURNTABLE_SECONDS,
  chronicleFramingOf,
  lastToFirstStills,
  pickFinalSealFrame,
  type ChronicleFraming,
} from "@/lib/chronicle/chronicle-turntable";
import {
  chronicleTurntableSupported,
  registerChronicleTurntable,
  setChronicleTurntableVisible,
  type ChronicleTurntableEntry,
} from "@/lib/chronicle/chronicle-turntable-hub";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";

type Props = {
  projectId: string;
  /** Pass when the parent already holds the timeline; otherwise it loads when near view. */
  frames?: PublicChronicleFrame[] | null;
  fallbackSrc?: string | null;
  fallbackKind?: "image" | "video" | null;
  placeholder?: string;
  className?: string;
  label?: string;
  onFraming?: (framing: ChronicleFraming) => void;
};

const FLIP_MS = 900;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function disposeScene(scene: THREE.Scene) {
  const seen = new Set<THREE.Material>();
  scene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of mats) {
      if (seen.has(material)) continue;
      seen.add(material);
      material.dispose();
    }
    const light = child as THREE.DirectionalLight;
    light.shadow?.map?.dispose();
  });
}

/**
 * The vault's final image: a 360 turntable of the last Seal from the default camera.
 * Without a display mesh it plays the stills from last version to first, then the cover.
 */
export function VaultFinalTurntable({
  projectId,
  frames,
  fallbackSrc,
  fallbackKind,
  placeholder,
  className,
  label,
  onFraming,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const entryRef = useRef<ChronicleTurntableEntry | null>(null);
  const onFramingRef = useRef(onFraming);
  onFramingRef.current = onFraming;
  const { near, visible } = useInView(hostRef);
  const visibleRef = useRef(visible);
  visibleRef.current = visible;
  const fetched = usePublicVaultFrames(projectId, frames === undefined && near);
  const timeline = frames === undefined ? fetched : frames;
  const seal = useMemo(() => pickFinalSealFrame(timeline), [timeline]);
  const stills = useMemo(() => lastToFirstStills(timeline), [timeline]);
  const sealKey = seal
    ? (seal.modelRefs?.length ? seal.modelRefs.map((r) => r.url).join("|") : seal.modelUrl) || ""
    : "";
  const [spinning, setSpinning] = useState(false);
  const [meshFailed, setMeshFailed] = useState(false);
  const [framing, setFraming] = useState<ChronicleFraming | null>(null);
  const [flipIndex, setFlipIndex] = useState(0);

  const useTurntable = Boolean(sealKey) && !meshFailed && near;
  const useFlip = !useTurntable && stills.length > 1;

  useEffect(() => {
    if (!useTurntable || !seal) return;
    const canvas = canvasRef.current;
    if (!canvas || !chronicleTurntableSupported()) {
      setMeshFailed(true);
      return;
    }
    let dead = false;
    let unregister: (() => void) | null = null;
    let scene: THREE.Scene | null = null;
    const refs = seal.modelRefs?.length
      ? seal.modelRefs
      : seal.modelUrl
        ? [{ url: seal.modelUrl, matrix: null as number[] | null }]
        : [];

    void (async () => {
      const loaded = await Promise.all(refs.map((ref) => loadChronicleMesh(ref.url)));
      if (dead) return;
      if (loaded.length === 0 || loaded.some((mesh) => !mesh)) {
        setMeshFailed(true);
        return;
      }
      scene = new THREE.Scene();
      scene.background = new THREE.Color(CHRONICLE_ORBIT_VIEW.bg);
      const material = new THREE.MeshStandardMaterial({
        color: CHRONICLE_ORBIT_VIEW.mesh,
        roughness: CHRONICLE_ORBIT_VIEW.meshRoughness,
        metalness: CHRONICLE_ORBIT_VIEW.meshMetalness,
      });
      prepareChronicleSurface(material);
      const edges = chronicleEdgeMaterial();
      const model = new THREE.Group();
      loaded.forEach((mesh, index) => {
        if (!mesh) return;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(mesh.positions.slice(), 3));
        geo.setIndex(new THREE.BufferAttribute(mesh.indices.slice(), 1));
        geo.computeVertexNormals();
        const solid = new THREE.Mesh(geo, material);
        addChronicleCreases(solid, edges);
        const matrix = refs[index]?.matrix;
        if (matrix && matrix.length === 16) {
          solid.matrix.fromArray(matrix);
          solid.matrixAutoUpdate = false;
        }
        model.add(solid);
      });
      const box = new THREE.Box3().setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      const span = box.getSize(new THREE.Vector3()).length() || 1;
      model.position.copy(center).negate();
      model.add(chronicleContactGround(span, box.min.z - span * 0.012));
      const spin = new THREE.Group();
      spin.add(model);
      scene.add(spin);
      fitChronicleOrbitLights(scene, span);

      const nextFraming = chronicleFramingOf(box);
      setFraming(nextFraming);
      onFramingRef.current?.(nextFraming);

      const camera = new THREE.PerspectiveCamera(32, 1, span * 0.01, span * 40);
      const pose = chronicleOrbitViewPose("perspective", span);
      camera.up.set(...pose.up);
      camera.position.set(...pose.position);
      camera.lookAt(0, 0, 0);

      const still = prefersReducedMotion();
      const turn = (Math.PI * 2) / CHRONICLE_TURNTABLE_SECONDS;
      const entry: ChronicleTurntableEntry = {
        scene,
        camera,
        canvas,
        visible: false,
        drawn: false,
        tick: (seconds) => {
          if (still || seconds <= 0) return false;
          spin.rotation.z += seconds * turn;
          return true;
        },
        onFirstDraw: () => {
          if (!dead) setSpinning(true);
        },
      };
      entryRef.current = entry;
      unregister = registerChronicleTurntable(entry);
      setChronicleTurntableVisible(entry, visibleRef.current);
    })().catch(() => {
      if (!dead) setMeshFailed(true);
    });

    return () => {
      dead = true;
      unregister?.();
      entryRef.current = null;
      if (scene) disposeScene(scene);
      setSpinning(false);
    };
    // sealKey is the identity of the final Seal geometry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useTurntable, sealKey]);

  useEffect(() => {
    const entry = entryRef.current;
    if (entry) setChronicleTurntableVisible(entry, visible);
  }, [visible, spinning]);

  useEffect(() => {
    setFlipIndex(0);
  }, [stills]);

  useEffect(() => {
    if (!useFlip || !visible || prefersReducedMotion()) return;
    const timer = window.setInterval(() => {
      setFlipIndex((i) => (i + 1) % stills.length);
    }, FLIP_MS);
    return () => window.clearInterval(timer);
  }, [useFlip, visible, stills.length]);

  useEffect(() => {
    if (useTurntable || !useFlip) return;
    const first = stills[0];
    if (!first) return;
    const img = new Image();
    img.onload = () => {
      if (!img.naturalWidth || !img.naturalHeight) return;
      const ratio = img.naturalWidth / img.naturalHeight;
      const next: ChronicleFraming = ratio > 1.2 ? "horizontal" : ratio < 0.85 ? "vertical" : "square";
      setFraming(next);
      onFramingRef.current?.(next);
    };
    img.src = first;
  }, [useTurntable, useFlip, stills]);

  const poster = stills[0] || fallbackSrc || null;
  const flipSrc = useFlip ? stills[flipIndex] ?? stills[0] : null;

  return (
    <div
      ref={hostRef}
      className={`esi-vault-turntable${spinning ? " is-spinning" : ""}${className ? ` ${className}` : ""}`}
      data-framing={framing ?? undefined}
      style={framing ? { aspectRatio: CHRONICLE_FRAMING_ASPECT[framing] } : undefined}
      role="img"
      aria-label={label || "Final Seal"}
    >
      {flipSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={flipSrc} src={flipSrc} alt="" className="esi-vault-turntable__still" draggable={false} />
      ) : poster && (useTurntable || fallbackKind !== "video") ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt="" className="esi-vault-turntable__still" draggable={false} />
      ) : fallbackSrc ? (
        <VaultFaceMedia
          src={fallbackSrc}
          kind={fallbackKind}
          className="esi-vault-turntable__still"
          videoClassName="esi-vault-turntable__still"
          placeholder={placeholder}
          playInView
        />
      ) : (
        <span className="esi-vault-turntable__empty">{placeholder}</span>
      )}
      {useTurntable ? <canvas ref={canvasRef} className="esi-vault-turntable__canvas" aria-hidden /> : null}
    </div>
  );
}
