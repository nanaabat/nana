"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { parseOooDisplayMesh, type OooDisplayMesh } from "@/lib/chronicle/ooo-display-mesh";
import {
  attachChronicleWorldAxes,
  CHRONICLE_ORBIT_VIEW,
  configureChronicleOrbitControls,
  createChronicleOrbitRenderer,
  fitChronicleOrbitLights,
} from "@/lib/chronicle/chronicle-orbit-rig";
import { ChronicleOrbitAxesHud } from "@/components/chronicle/ChronicleOrbitAxesHud";

export type ChronicleModelRef = {
  url: string;
  matrix?: number[] | null;
};

type Props = {
  modelUrl?: string | null;
  modelRefs?: ChronicleModelRef[] | null;
  stillSrc?: string | null;
  alt: string;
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

/**
 * Orbit the Seal/moment display mesh. Pieces are content-addressed, so a shape
 * already on screen is drawn from memory. Dragging stays on the GPU.
 */
export function ChronicleModelOrbit({ modelUrl, modelRefs, stillSrc, alt }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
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
    if (!host || sources.length === 0) return;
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
        const loaded = await Promise.all(sources.map((ref) => loadMesh(ref.url)));
        if (dead) return;
        if (loaded.some((mesh) => !mesh)) throw new Error("mesh missing");

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(CHRONICLE_ORBIT_VIEW.bg);
        const material = new THREE.MeshStandardMaterial({
          color: CHRONICLE_ORBIT_VIEW.mesh,
          roughness: CHRONICLE_ORBIT_VIEW.meshRoughness,
          metalness: CHRONICLE_ORBIT_VIEW.meshMetalness,
        });
        materials.push(material);
        const group = new THREE.Group();

        loaded.forEach((mesh, index) => {
          if (!mesh) return;
          const geo = new THREE.BufferGeometry();
          geo.setAttribute("position", new THREE.BufferAttribute(mesh.positions.slice(), 3));
          geo.setIndex(new THREE.BufferAttribute(mesh.indices.slice(), 1));
          geo.computeVertexNormals();
          geos.push(geo);
          const solid = new THREE.Mesh(geo, material);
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
        const span = box.getSize(new THREE.Vector3()).length() || 1;
        group.position.sub(center);

        fitChronicleOrbitLights(scene, span);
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
    // sources is rebuilt each render; sourceKey is the stable identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceKey]);

  if (failed && stillSrc) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={stillSrc} alt={alt} className="esi-tm-machine__project-img" draggable={false} />
    );
  }

  return (
    <div className="esi-tm-model" ref={hostRef} role="img" aria-label={`${alt}. Drag to orbit the model.`}>
      {!ready && stillSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={stillSrc} alt="" className="esi-tm-machine__project-img" draggable={false} />
      ) : null}
      <ChronicleOrbitAxesHud />
      <p className="esi-tm-orbit__hint">Drag to orbit</p>
    </div>
  );
}
