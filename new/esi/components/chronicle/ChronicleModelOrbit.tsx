"use client";

import { useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  loadChronicleMesh,
  peekChronicleMesh,
  peekChronicleMeshBounds,
} from "@/lib/chronicle/chronicle-mesh-cache";
import {
  chronicleRefsBox,
  growChronicleOrbitFrame,
  readChronicleOrbitPose,
  rememberChronicleOrbitPose,
} from "@/lib/chronicle/chronicle-orbit-memory";
import type { OooDisplayMesh } from "@/lib/chronicle/ooo-display-mesh";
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
  /** Sheet camera shared by vault and Chronicle. Without it, the orbit frames this moment alone. */
  scope?: string | null;
  /** Every moment on this sheet, so the frame holds the whole story from first to last. */
  timelineRefs?: ChronicleModelRef[][] | null;
};

const VIEW_SETTLE_MS = 320;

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
 * The frame and camera belong to the sheet, not the moment, so time travel reads
 * as one fixed camera until someone moves it.
 */
export function ChronicleModelOrbit({
  modelUrl,
  modelRefs,
  stillSrc,
  alt,
  scope,
  timelineRefs,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<ChronicleOrbitRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const orbitRef = useRef<ChronicleCadOrbit | null>(null);
  const scopeKey = scope?.trim() || null;
  const scopeRef = useRef(scopeKey);
  scopeRef.current = scopeKey;
  const timelineRef = useRef(timelineRefs ?? null);
  timelineRef.current = timelineRefs ?? null;
  const localPose = useRef<ChronicleOrbitPose | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const sources: ChronicleModelRef[] = modelRefs?.length
    ? modelRefs
    : modelUrl
      ? [{ url: modelUrl }]
      : [];
  const sourceKey = sources.map((ref) => `${ref.url}:${(ref.matrix ?? []).join(",")}`).join("|");

  const readPose = () =>
    scopeRef.current ? readChronicleOrbitPose(scopeRef.current) : localPose.current;
  const savePose = (pose: ChronicleOrbitPose) => {
    if (scopeRef.current) rememberChronicleOrbitPose(scopeRef.current, pose);
    else localPose.current = pose;
  };

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(CHRONICLE_ORBIT_VIEW.bg);
    sceneRef.current = scene;
    const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 100);
    camera.up.set(0, 0, 1);
    const renderer = createChronicleOrbitRenderer(host);
    let settle = 0;
    const orbit = createChronicleCadOrbit(camera, renderer.domElement, {
      onManipulate: () => savePose(orbit.pose()),
    });
    orbitRef.current = orbit;
    const applyView: ChronicleOrbitRig["applyView"] = (name) => {
      orbit.applyView(name);
      window.clearTimeout(settle);
      settle = window.setTimeout(() => savePose(orbit.pose()), VIEW_SETTLE_MS);
    };
    rigRef.current = { camera, applyView };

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
      window.clearTimeout(settle);
      observer.disconnect();
      orbit.dispose();
      dropModel(scene);
      rigRef.current = null;
      orbitRef.current = null;
      sceneRef.current = null;
      renderer.domElement.remove();
      renderer.dispose();
    };
    // savePose reads refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    const scene = sceneRef.current;
    const orbit = orbitRef.current;
    if (!scene || !orbit || sources.length === 0) return;
    let dead = false;
    const timeline = timelineRef.current ?? [];
    const anchors = [timeline[0], timeline[timeline.length - 1]]
      .flatMap((refs) => refs ?? [])
      .filter((ref) => ref?.url);

    const place = (loaded: Array<OooDisplayMesh | null>) => {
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
      const own = new THREE.Box3().setFromObject(group);
      const story = chronicleRefsBox(
        (timelineRef.current ?? []).flat(),
        peekChronicleMeshBounds,
      );
      if (story) own.union(story);
      const frameBox = growChronicleOrbitFrame(scopeRef.current, own);
      const center = frameBox.getCenter(new THREE.Vector3());
      const span = frameBox.getSize(new THREE.Vector3()).length() || 1;
      group.position.copy(center).negate();
      group.add(chronicleContactGround(span, frameBox.min.z - span * 0.012));
      fitChronicleOrbitLights(scene, span);

      orbit.setSpan(span);
      const saved = readPose();
      if (saved) orbit.restore(saved);
      else orbit.applyView("perspective", false);
      setFailed(false);
      setReady(true);
    };

    const cleanup = () => {
      dead = true;
    };

    const peeked = sources.map((ref) => peekChronicleMesh(ref.url));
    const anchorsKnown = anchors.every((ref) => peekChronicleMeshBounds(ref.url));
    if (peeked.every((mesh) => mesh) && anchorsKnown) {
      try {
        place(peeked);
      } catch {
        setFailed(true);
      }
      return cleanup;
    }

    setReady(false);
    void (async () => {
      try {
        const [loaded] = await Promise.all([
          Promise.all(sources.map((ref) => loadChronicleMesh(ref.url))),
          Promise.allSettled(anchors.map((ref) => loadChronicleMesh(ref.url))),
        ]);
        if (dead) return;
        place(loaded);
      } catch {
        if (!dead) setFailed(true);
      }
    })();

    return cleanup;
    // sources is rebuilt each render; sourceKey is the stable identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceKey, scopeKey]);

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
