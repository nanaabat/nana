"use client";

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";

type Props = {
  src: string;
  alt: string;
  onError?: () => void;
};

/**
 * Cheap Speckle-like orbit: drag the stored viewport still in CSS 3D.
 * No mesh bytes. Real rebuild stays Land / Open Exact in CAD.
 */
export function ChronicleOrbitPreview({ src, alt, onError }: Props) {
  const [yaw, setYaw] = useState(12);
  const [pitch, setPitch] = useState(-6);
  const [dragging, setDragging] = useState(false);
  const [paintSrc, setPaintSrc] = useState(src);
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  useEffect(() => {
    setYaw(12);
    setPitch(-6);
  }, [src]);

  useLayoutEffect(() => {
    if (!src || src === paintSrc) return;
    let dead = false;
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    const finish = () => {
      if (!dead) setPaintSrc(src);
    };
    if (img.complete && img.naturalWidth > 0) {
      finish();
      return;
    }
    if (typeof img.decode === "function") {
      void img.decode().then(finish).catch(finish);
    } else {
      img.onload = finish;
      img.onerror = finish;
    }
    return () => {
      dead = true;
    };
  }, [src, paintSrc]);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, yaw, pitch };
    setDragging(true);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start) return;
    const dyaw = (e.clientX - start.x) * 0.35;
    const dpitch = (e.clientY - start.y) * -0.22;
    setYaw(start.yaw + dyaw);
    setPitch(Math.max(-28, Math.min(28, start.pitch + dpitch)));
  }

  function endDrag(e: PointerEvent<HTMLDivElement>) {
    if (drag.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        /* already released */
      }
    }
    drag.current = null;
    setDragging(false);
  }

  return (
    <div
      className={`esi-tm-orbit${dragging ? " is-dragging" : ""}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      role="img"
      aria-label={`${alt}. Drag to orbit this still.`}
    >
      <div
        className="esi-tm-orbit__stage"
        style={{
          transform: `rotateX(${pitch}deg) rotateY(${yaw}deg)`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={paintSrc}
          alt=""
          className="esi-tm-machine__project-img esi-tm-orbit__img"
          draggable={false}
          onError={onError}
        />
      </div>
      <p className="esi-tm-orbit__hint">Drag to orbit</p>
    </div>
  );
}
