"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { parseOooDisplayMesh } from "@/lib/chronicle/ooo-display-mesh";

type Props = {
  modelUrl: string;
  stillSrc?: string | null;
  alt: string;
};

/**
 * Orbit the Seal/moment display mesh. The still is only the stand-in while the mesh loads.
 */
export function ChronicleModelOrbit({ modelUrl, stillSrc, alt }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let dead = false;
    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let observer: ResizeObserver | null = null;
    let frame = 0;

    const stop = () => {
      dead = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      controls?.dispose();
      renderer?.dispose();
      renderer = null;
    };

    void (async () => {
      try {
        const res = await fetch(modelUrl, { credentials: "include", cache: "force-cache" });
        if (!res.ok) throw new Error("mesh missing");
        const parsed = parseOooDisplayMesh(new Uint8Array(await res.arrayBuffer()));
        if (!parsed || dead) throw new Error("mesh unreadable");

        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(parsed.positions, 3));
        geo.setIndex(new THREE.BufferAttribute(parsed.indices, 1));
        geo.computeVertexNormals();
        geo.computeBoundingBox();
        const box = geo.boundingBox ?? new THREE.Box3();
        const center = box.getCenter(new THREE.Vector3());
        const span = box.getSize(new THREE.Vector3()).length() || 1;
        geo.translate(-center.x, -center.y, -center.z);

        const scene = new THREE.Scene();
        scene.background = new THREE.Color("#c5c8cc");
        const material = new THREE.MeshStandardMaterial({
          color: "#e7e7e4",
          roughness: 0.62,
          metalness: 0.04,
        });
        scene.add(new THREE.Mesh(geo, material));
        scene.add(new THREE.AmbientLight("#ffffff", 0.72));
        const key = new THREE.DirectionalLight("#ffffff", 1.15);
        key.position.set(span, span * 1.4, span * 0.8);
        scene.add(key);

        const camera = new THREE.PerspectiveCamera(32, 1, span / 100, span * 20);
        camera.position.set(span * 0.72, span * 0.48, span * 0.86);
        camera.lookAt(0, 0, 0);

        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        host.appendChild(renderer.domElement);

        controls = new OrbitControls(camera, renderer.domElement);
        controls.enablePan = false;
        controls.enableDamping = true;
        controls.target.set(0, 0, 0);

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

        return () => observer.disconnect();
      } catch {
        if (!dead) setFailed(true);
      }
    })();

    return stop;
  }, [modelUrl]);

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
      <p className="esi-tm-orbit__hint">Drag to orbit</p>
    </div>
  );
}
