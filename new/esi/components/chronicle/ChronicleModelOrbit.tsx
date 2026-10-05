"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { parseOooDisplayMesh, type OooDisplayMesh } from "@/lib/chronicle/ooo-display-mesh";
import {
  addChronicleCreases,
  chronicleContactGround,
  chronicleEdgeMaterial,
  prepareChronicleSurface,
} from "@/lib/chronicle/chronicle-orbit-shade";
import {
  CHRONICLE_ORBIT_VIEW,
  createChronicleCadOrbit,
  createChronicleOrbitRenderer,
  fitChronicleOrbitLights,
  type ChronicleCadOrbit,
  type ChronicleOrbitPose,
} from "@/lib/chronicle/chronicle-orbit-rig";
import {
  ChronicleOrbitAxesHud,
  type ChronicleOrbitRig,
} from "@/components/chronicle/ChronicleOrbitAxesHud";

export type ChronicleModelRef = {
  url: string;
  matrix?: number[] | null;
};

type Props = {
  modelUrl?: string | null;
  modelRefs?: ChronicleModelRef[] | null;
  stillSrc?: string | null;
  alt: string;
  /** Survives scrubbing to the next moment or seal so the orbit does not snap back. */
  poseRef?: { current: ChronicleOrbitPose | null };
};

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

function dropModel(scene: THREE.Scene) {
  const old = scene.getObjectByName("chronicle-model");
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

/**
 * Orbit the Seal/moment display mesh. Pieces are content-addressed, so a shape
 * already on screen is drawn from memory. Dragging stays on the GPU.
 * Vertices stay in Rhino's Z-up frame. The placement matrix is column-major.
 */
export function ChronicleModelOrbit({ modelUrl, modelRefs, stillSrc, alt, poseRef }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<ChronicleOrbitRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const orbitRef = useRef<ChronicleCadOrbit | null>(null);
  const framedRef = useRef(false);
  const localPose = useRef<ChronicleOrbitPose | null>(null);
  const poseStoreRef = useRef(poseRef ?? localPose);
  poseStoreRef.current = poseRef ?? localPose;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const sources: ChronicleModelRef[] = modelRefs?.length
    ? modelRefs
    : modelUrl
      ? [{ url: modelUrl }]
      : [];
  const sourceKey = sources.map((ref) => `${ref.url}:${(ref.matrix ?? []).join(",")}`).join("|");

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(CHRONICLE_ORBIT_VIEW.bg);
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
      if (framedRef.current) poseStoreRef.current.current = orbit.pose();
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
    if (!scene || !orbit || sources.length === 0) return;
    let dead = false;

    void (async () => {
      try {
        const loaded = await Promise.all(sources.map((ref) => loadMesh(ref.url)));
        if (dead) return;
        if (loaded.some((mesh) => !mesh)) throw new Error("mesh missing");

        dropModel(scene);
        const material = new THREE.MeshStandardMaterial({
          color: CHRONICLE_ORBIT_VIEW.mesh,
          roughness: CHRONICLE_ORBIT_VIEW.meshRoughness,
          metalness: CHRONICLE_ORBIT_VIEW.meshMetalness,
        });
        prepareChronicleSurface(material);
        const edges = chronicleEdgeMaterial();
        const group = new THREE.Group();
        group.name = "chronicle-model";

        loaded.forEach((mesh, index) => {
          if (!mesh) return;
          const geo = new THREE.BufferGeometry();
          geo.setAttribute("position", new THREE.BufferAttribute(mesh.positions.slice(), 3));
          geo.setIndex(new THREE.BufferAttribute(mesh.indices.slice(), 1));
          geo.computeVertexNormals();
          const solid = new THREE.Mesh(geo, material);
          addChronicleCreases(solid, edges);
          const matrix = sources[index]?.matrix;
          if (matrix && matrix.length === 16) {
            solid.matrix.fromArray(matrix);
            solid.matrixAutoUpdate = false;
          }
          group.add(solid);
        });

        scene.add(group);
        const box = new THREE.Box3().setFromObject(group);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const span = size.length() || 1;
        group.position.sub(center);
        group.add(chronicleContactGround(span, box.min.z - span * 0.012));
        fitChronicleOrbitLights(scene, span);

        const saved = framedRef.current ? orbit.pose() : poseStoreRef.current.current;
        orbit.setSpan(span);
        if (saved) orbit.restore(saved);
        else orbit.applyView("perspective", false);
        framedRef.current = true;
        poseStoreRef.current.current = orbit.pose();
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
      if (framedRef.current && orbitRef.current) {
        poseStoreRef.current.current = orbitRef.current.pose();
      }
    };
    // sources is rebuilt each render; sourceKey is the stable identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceKey]);

  return (
    <div
      className={`esi-tm-model${failed ? " is-fallback" : ""}`}
      ref={hostRef}
      role="img"
      aria-label={`${alt}. Drag to orbit the model.`}
    >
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
