"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { PerspectiveCamera } from "three";
import { Quaternion, Vector3 } from "three";
import {
  applyChronicleOrbitView,
  CHRONICLE_ORBIT_VIEWS,
  type ChronicleOrbitViewName,
} from "@/lib/chronicle/chronicle-orbit-rig";

export type ChronicleOrbitRig = {
  camera: PerspectiveCamera;
  controls: OrbitControls;
  span: number;
};

type Props = {
  rigRef: { current: ChronicleOrbitRig | null };
};

const GIZMO_W = 132;
const GIZMO_H = 112;

const AXIS = [
  { id: "right" as const, dir: new Vector3(1, 0, 0), color: "#e85555", label: "X" },
  { id: "top" as const, dir: new Vector3(0, 1, 0), color: "#42c76a", label: "Y" },
  { id: "front" as const, dir: new Vector3(0, 0, 1), color: "#4a9ae8", label: "Z" },
];

function drawAxisLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fill: string,
) {
  ctx.font = "700 15px system-ui, sans-serif";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

/** Corner XYZ triad. Click an axis or a named look to match Rhino's standard views. */
export function ChronicleOrbitAxesHud({ rigRef }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<ChronicleOrbitViewName>("perspective");

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let frame = 0;
    const inv = new Quaternion();
    const tip = new Vector3();
    const draw = () => {
      const camera = rigRef.current?.camera;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      const ox = w * 0.46;
      const oy = h * 0.56;
      const len = Math.min(w, h) * 0.38;

      ctx.fillStyle = "rgba(12, 16, 22, 0.42)";
      ctx.beginPath();
      ctx.roundRect(4, 4, w - 8, h - 8, 8);
      ctx.fill();

      if (camera) {
        inv.copy(camera.quaternion).invert();
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        ctx.beginPath();
        ctx.arc(ox, oy, 3.5, 0, Math.PI * 2);
        ctx.fill();

        for (const axis of AXIS) {
          tip.copy(axis.dir).applyQuaternion(inv);
          const toward = tip.z >= 0;
          const x2 = ox + tip.x * len;
          const y2 = oy - tip.y * len;
          ctx.strokeStyle = toward ? axis.color : "rgba(140, 148, 158, 0.55)";
          ctx.lineWidth = toward ? 3.5 : 2;
          ctx.setLineDash(toward ? [] : [4, 3]);
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.setLineDash([]);
          if (toward) {
            drawAxisLabel(ctx, axis.label, x2 + 3, y2 + 5, axis.color);
          }
        }
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [rigRef]);

  function choose(name: ChronicleOrbitViewName) {
    const rig = rigRef.current;
    if (!rig) return;
    applyChronicleOrbitView(rig.camera, rig.controls, rig.span, name);
    setView(name);
  }

  function onCanvasClick(event: MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const camera = rigRef.current?.camera;
    if (!canvas || !camera) return;
    const rect = canvas.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((event.clientY - rect.top) / rect.height) * canvas.height;
    const inv = camera.quaternion.clone().invert();
    const ox = canvas.width * 0.46;
    const oy = canvas.height * 0.56;
    const len = Math.min(canvas.width, canvas.height) * 0.38;
    let best: ChronicleOrbitViewName | null = null;
    let bestD = 26;
    for (const axis of AXIS) {
      const tip = axis.dir.clone().applyQuaternion(inv);
      if (tip.z < 0) continue;
      const d = Math.hypot(px - (ox + tip.x * len), py - (oy - tip.y * len));
      if (d < bestD) {
        bestD = d;
        best = axis.id;
      }
    }
    if (best) choose(best);
  }

  return (
    <div className="esi-tm-orbit__axes">
      <p className="esi-tm-orbit__axes-title">Views</p>
      <canvas
        ref={canvasRef}
        className="esi-tm-orbit__axes-gizmo"
        width={GIZMO_W}
        height={GIZMO_H}
        aria-label="World axes. Click X for Right, Y for Top, Z for Front."
        onClick={onCanvasClick}
      />
      <p className="esi-tm-orbit__axes-legend" aria-hidden>
        <span className="esi-tm-orbit__axes-x">X</span>
        <span className="esi-tm-orbit__axes-y">Y</span>
        <span className="esi-tm-orbit__axes-z">Z</span>
      </p>
      <div className="esi-tm-orbit__views" role="group" aria-label="Standard views">
        {CHRONICLE_ORBIT_VIEWS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={view === item.id ? "is-on" : undefined}
            onClick={() => choose(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
