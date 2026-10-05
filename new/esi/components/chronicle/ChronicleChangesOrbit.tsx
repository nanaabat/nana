"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { parseOooDisplayMesh, type OooDisplayMesh } from "@/lib/chronicle/ooo-display-mesh";
import {
  addChronicleCreases,
  armChronicleKeyShadow,
  chronicleContactGround,
  chronicleEdgeMaterial,
  chronicleHemisphere,
  prepareChronicleSurface,
} from "@/lib/chronicle/chronicle-orbit-shade";
import {
  createChronicleCadOrbit,
  createChronicleOrbitRenderer,
  type ChronicleCadOrbit,
  type ChronicleOrbitPose,
} from "@/lib/chronicle/chronicle-orbit-rig";
import {
  ChronicleOrbitAxesHud,
  type ChronicleOrbitRig,
} from "@/components/chronicle/ChronicleOrbitAxesHud";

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

function fitChangesLights(scene: THREE.Scene, span: number) {
  for (const child of [...scene.children]) {
    if (!child.userData.chronicleChangesLight) continue;
    const light = child as THREE.DirectionalLight;
    light.shadow?.map?.dispose();
    scene.remove(child);
  }
  const add = (light: THREE.Light) => {
    light.userData.chronicleChangesLight = true;
    scene.add(light);
  };
  add(new THREE.AmbientLight("#fff8f0", 0.32));
  add(chronicleHemisphere(0.42));
  const key = new THREE.DirectionalLight("#ffffff", 1.28);
  key.position.set(span * 0.7, -span * 0.45, span * 1.35);
  armChronicleKeyShadow(key, span);
  add(key);
  const fill = new THREE.DirectionalLight("#c8d0d8", 0.28);
  fill.position.set(-span * 0.65, span * 0.4, span * 0.3);
  add(fill);
}

function dropModel(scene: THREE.Scene) {
  const old = scene.getObjectByName("chronicle-changes");
  if (!old) return;
  scene.remove(old);
  const seen = new Set<THREE.Material>();
  old.traverse((child) => {
    const mesh = child as THREE.Mesh;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of mats) {
      if (seen.has(material)) continue;
      seen.add(material);
      material.dispose();
    }
  });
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
  const rigRef = useRef<ChronicleOrbitRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const orbitRef = useRef<ChronicleCadOrbit | null>(null);
  const framedRef = useRef(false);
  const poseRef = useRef<ChronicleOrbitPose | null>(null);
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
    if (!host) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(CHANGES_BG);
    sceneRef.current = scene;
    const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 100);
    camera.up.set(0, 0, 1);
    const renderer = createChronicleOrbitRenderer(host);
    const orbit = createChronicleCadOrbit(camera, renderer.domElement);
    orbitRef.current = orbit;
    rigRef.current = { camera, applyView: (name) => orbit.applyView(name) };

    const resize = () => {
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    let dead = false;
    let frame = 0;
    const tick = () => {
      if (dead) return;
      orbit.update();
      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      if (framedRef.current) poseRef.current = orbit.pose();
      observer.disconnect();
      orbit.dispose();
      dropModel(scene);
      rigRef.current = null;
      orbitRef.current = null;
      sceneRef.current = null;
      renderer.domElement.remove();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    const orbit = orbitRef.current;
    if (!scene || !orbit || pieces.length === 0) return;
    let dead = false;

    void (async () => {
      try {
        const loaded = await Promise.all(pieces.map((ref) => loadMesh(ref.url)));
        if (dead) return;
        if (loaded.every((mesh) => !mesh)) throw new Error("mesh missing");

        dropModel(scene);
        const group = new THREE.Group();
        group.name = "chronicle-changes";

        const edges = chronicleEdgeMaterial();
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
          prepareChronicleSurface(material);
          return material;
        };

        loaded.forEach((mesh, index) => {
          if (!mesh) return;
          const piece = pieces[index]!;
          const geo = new THREE.BufferGeometry();
          geo.setAttribute("position", new THREE.BufferAttribute(mesh.positions.slice(), 3));
          geo.setIndex(new THREE.BufferAttribute(mesh.indices.slice(), 1));
          geo.computeVertexNormals();
          const solid = new THREE.Mesh(geo, matFor(piece.role));
          addChronicleCreases(solid, edges, piece.role !== "removed");
          const matrix = piece.matrix;
          if (matrix && matrix.length === 16) {
            solid.matrix.fromArray(matrix);
            solid.matrixAutoUpdate = false;
          }
          if (piece.role === "removed") solid.renderOrder = 2;
          group.add(solid);
        });

        scene.add(group);
        const box = new THREE.Box3().setFromObject(group);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const span = size.length() || 1;
        group.position.sub(center);
        group.add(chronicleContactGround(span, box.min.z - span * 0.012));
        fitChangesLights(scene, span);

        const saved = framedRef.current ? orbit.pose() : poseRef.current;
        orbit.setSpan(span);
        if (saved) orbit.restore(saved);
        else orbit.applyView("perspective", false);
        framedRef.current = true;
        poseRef.current = orbit.pose();
        const camera = rigRef.current?.camera;
        if (camera) rigRef.current = { camera, applyView: (name) => orbit.applyView(name) };
        setFailed(false);
        setReady(true);
      } catch {
        if (!dead) setFailed(true);
      }
    })();

    return () => {
      dead = true;
      if (framedRef.current && orbitRef.current) poseRef.current = orbitRef.current.pose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceKey]);

  if (pieces.length === 0) {
    return null;
  }

  return (
    <div
      className={`esi-tm-model esi-tm-changes-orbit${failed ? " is-fallback" : ""}`}
      ref={hostRef}
      role="img"
      aria-label={`${alt}. Drag to orbit Changes.`}
    >
      {failed && !stillSrc ? (
        <p className="esi-tm-looking-diff__color-empty">
          Could not load display meshes for Changes. Stills map may still work below.
        </p>
      ) : null}
      {failed && stillSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={stillSrc} alt={alt} className="esi-tm-machine__project-img" draggable={false} />
      ) : !ready && stillSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={stillSrc} alt="" className="esi-tm-machine__project-img" draggable={false} />
      ) : null}
      {failed ? null : <ChronicleOrbitAxesHud rigRef={rigRef} />}
      {failed ? null : <p className="esi-tm-orbit__hint">Drag to orbit</p>}
    </div>
  );
}

export function chronicleChangesHasMesh(frame: {
  modelRefs?: ChangesModelRef[] | null;
  modelUrl?: string | null;
}): boolean {
  return Boolean(frame.modelRefs?.length || frame.modelUrl);
}
