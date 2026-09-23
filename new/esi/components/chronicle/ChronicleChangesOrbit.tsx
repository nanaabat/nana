"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { parseOooDisplayMesh, type OooDisplayMesh } from "@/lib/chronicle/ooo-display-mesh";
import {
  attachChronicleWorldAxes,
  configureChronicleOrbitControls,
  createChronicleOrbitRenderer,
} from "@/lib/chronicle/chronicle-orbit-rig";
import { ChronicleOrbitAxesHud } from "@/components/chronicle/ChronicleOrbitAxesHud";

export type ChangesModelRef = {
  url: string;
  matrix?: number[] | null;
};

type Props = {
  pastRefs?: ChangesModelRef[] | null;
  presentRefs?: ChangesModelRef[] | null;
  pastModelUrl?: string | null;
  presentModelUrl?: string | null;
  stillSrc?: string | null;
  alt: string;
};

type Role = "same" | "added" | "removed" | "moved";

/** Soft industrial Changes palette: cream base, signature orange add, cool slate remove. */
const CHANGES_BG = "#d9d4cc";
const MAT = {
  same: { color: "#efe9e0", roughness: 0.68, metalness: 0.03, opacity: 1 },
  added: { color: "#ff6a3d", roughness: 0.55, metalness: 0.08, opacity: 1 },
  removed: { color: "#8b9199", roughness: 0.72, metalness: 0.02, opacity: 0.38 },
  moved: { color: "#c4a574", roughness: 0.6, metalness: 0.06, opacity: 0.92 },
} as const;

const meshCache = new Map<string, OooDisplayMesh>();

function rememberMesh(url: string, mesh: OooDisplayMesh) {
  if (meshCache.size > 80) {
    const oldest = meshCache.keys().next().value;
    if (oldest) meshCache.delete(oldest);
  }
  meshCache.set(url, mesh);
}

async function loadMesh(url: string): Promise<OooDisplayMesh | null> {
  const hit = meshCache.get(url);
  if (hit) return hit;
  const res = await fetch(url, { credentials: "include", cache: "force-cache" });
  if (!res.ok) return null;
  const parsed = parseOooDisplayMesh(new Uint8Array(await res.arrayBuffer()));
  if (!parsed) return null;
  rememberMesh(url, parsed);
  return parsed;
}

function refsFrom(frame: {
  modelRefs?: ChangesModelRef[] | null;
  modelUrl?: string | null;
}): ChangesModelRef[] {
  if (frame.modelRefs?.length) return frame.modelRefs;
  if (frame.modelUrl) return [{ url: frame.modelUrl }];
  return [];
}

function matrixKey(matrix?: number[] | null): string {
  if (!matrix || matrix.length !== 16) return "";
  return matrix.map((n) => Number(n).toFixed(4)).join(",");
}

function classifyPieces(
  past: ChangesModelRef[],
  present: ChangesModelRef[],
): Array<ChangesModelRef & { role: Role }> {
  const pastByUrl = new Map<string, ChangesModelRef[]>();
  for (const ref of past) {
    const list = pastByUrl.get(ref.url) ?? [];
    list.push(ref);
    pastByUrl.set(ref.url, list);
  }
  const presentUrls = new Set(present.map((r) => r.url));
  const out: Array<ChangesModelRef & { role: Role }> = [];

  for (const ref of present) {
    const prior = pastByUrl.get(ref.url);
    if (!prior?.length) {
      out.push({ ...ref, role: "added" });
      continue;
    }
    const samePose = prior.some((p) => matrixKey(p.matrix) === matrixKey(ref.matrix));
    out.push({ ...ref, role: samePose ? "same" : "moved" });
  }

  for (const ref of past) {
    if (presentUrls.has(ref.url)) continue;
    out.push({ ...ref, role: "removed" });
  }

  return out;
}

/**
 * Orbitable Looking Diff Changes: cream present pieces, signature-orange adds,
 * translucent slate removes. Uses existing display-mesh CAS only (no new storage).
 */
export function ChronicleChangesOrbit({
  pastRefs,
  presentRefs,
  pastModelUrl,
  presentModelUrl,
  stillSrc,
  alt,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const past = useMemo(
    () => refsFrom({ modelRefs: pastRefs, modelUrl: pastModelUrl }),
    [pastRefs, pastModelUrl],
  );
  const present = useMemo(
    () => refsFrom({ modelRefs: presentRefs, modelUrl: presentModelUrl }),
    [presentRefs, presentModelUrl],
  );
  const pieces = useMemo(() => classifyPieces(past, present), [past, present]);
  const sourceKey = pieces
    .map((p) => `${p.role}:${p.url}:${matrixKey(p.matrix)}`)
    .join("|");

  useEffect(() => {
    const host = hostRef.current;
    if (!host || pieces.length === 0) return;
    setReady(false);
    setFailed(false);
    let dead = false;
    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let observer: ResizeObserver | null = null;
    let frame = 0;
    let disposeAxes: (() => void) | null = null;
    const geos: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    const stop = () => {
      dead = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      disposeAxes?.();
      disposeAxes = null;
      controls?.dispose();
      for (const geo of geos) geo.dispose();
      for (const material of materials) material.dispose();
      renderer?.domElement.remove();
      renderer?.dispose();
      renderer = null;
    };

    void (async () => {
      try {
        const loaded = await Promise.all(pieces.map((ref) => loadMesh(ref.url)));
        if (dead) return;
        if (loaded.every((mesh) => !mesh)) throw new Error("mesh missing");

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(CHANGES_BG);
        const group = new THREE.Group();

        const matFor = (role: Role) => {
          const spec = MAT[role];
          const material = new THREE.MeshStandardMaterial({
            color: spec.color,
            roughness: spec.roughness,
            metalness: spec.metalness,
            transparent: spec.opacity < 1,
            opacity: spec.opacity,
            depthWrite: spec.opacity >= 1,
            side: THREE.DoubleSide,
          });
          materials.push(material);
          return material;
        };

        loaded.forEach((mesh, index) => {
          if (!mesh) return;
          const piece = pieces[index]!;
          const geo = new THREE.BufferGeometry();
          geo.setAttribute("position", new THREE.BufferAttribute(mesh.positions.slice(), 3));
          geo.setIndex(new THREE.BufferAttribute(mesh.indices.slice(), 1));
          geo.computeVertexNormals();
          geos.push(geo);
          const solid = new THREE.Mesh(geo, matFor(piece.role));
          const matrix = piece.matrix;
          if (matrix && matrix.length === 16) {
            solid.matrix.fromArray(matrix);
            solid.matrixAutoUpdate = false;
          }
          // Draw removes after solids so the ghost reads through.
          if (piece.role === "removed") solid.renderOrder = 2;
          group.add(solid);
        });

        scene.add(group);
        const box = new THREE.Box3().setFromObject(group);
        const center = box.getCenter(new THREE.Vector3());
        const span = box.getSize(new THREE.Vector3()).length() || 1;
        group.position.sub(center);

        scene.add(new THREE.AmbientLight("#fff8f0", 0.78));
        const key = new THREE.DirectionalLight("#ffffff", 1.05);
        key.position.set(span, span * 1.35, span * 0.85);
        scene.add(key);
        const fill = new THREE.DirectionalLight("#c8d0d8", 0.35);
        fill.position.set(-span * 0.6, span * 0.3, -span * 0.5);
        scene.add(fill);
        disposeAxes = attachChronicleWorldAxes(scene, span);

        const camera = new THREE.PerspectiveCamera(32, 1, span / 100, span * 20);
        camera.position.set(span * 0.72, span * 0.48, span * 0.86);
        camera.lookAt(0, 0, 0);

        renderer = createChronicleOrbitRenderer(host);

        controls = new OrbitControls(camera, renderer.domElement);
        configureChronicleOrbitControls(controls, span);

        const resize = () => {
          const w = host.clientWidth || 1;
          const h = host.clientHeight || 1;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer?.setSize(w, h, false);
        };
        resize();
        observer = new ResizeObserver(resize);
        observer.observe(host);

        const tick = () => {
          if (dead) return;
          controls?.update();
          renderer?.render(scene, camera);
          frame = requestAnimationFrame(tick);
        };
        setReady(true);
        tick();
      } catch {
        if (!dead) setFailed(true);
      }
    })();

    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceKey]);

  if (pieces.length === 0) {
    return null;
  }

  if (failed && stillSrc) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={stillSrc} alt={alt} className="esi-tm-machine__project-img" draggable={false} />
    );
  }

  if (failed) {
    return (
      <p className="esi-tm-looking-diff__color-empty">
        Could not load display meshes for Changes. Stills map may still work below.
      </p>
    );
  }

  return (
    <div
      className="esi-tm-model esi-tm-changes-orbit"
      ref={hostRef}
      role="img"
      aria-label={`${alt}. Drag to orbit Changes.`}
    >
      {!ready && stillSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={stillSrc} alt="" className="esi-tm-machine__project-img" draggable={false} />
      ) : null}
      <ChronicleOrbitAxesHud />
      <p className="esi-tm-orbit__hint">Drag to orbit</p>
    </div>
  );
}

export function chronicleChangesHasMesh(frame: {
  modelRefs?: ChangesModelRef[] | null;
  modelUrl?: string | null;
}): boolean {
  return Boolean(frame.modelRefs?.length || frame.modelUrl);
}
