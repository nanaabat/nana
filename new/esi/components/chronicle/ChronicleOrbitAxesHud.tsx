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

const AXIS = [
  { id: "right" as const, dir: new Vector3(1, 0, 0), color: "#c94444", label: "X" },
  { id: "top" as const, dir: new Vector3(0, 1, 0), color: "#3a9a58", label: "Y" },
  { id: "front" as const, dir: new Vector3(0, 0, 1), color: "#3d7fbf", label: "Z" },
];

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
      if (camera) {
        inv.copy(camera.quaternion).invert();
        const ox = w * 0.42;
        const oy = h * 0.58;
        const len = Math.min(w, h) * 0.34;
        for (const axis of AXIS) {
          tip.copy(axis.dir).applyQuaternion(inv);
          const x2 = ox + tip.x * len;
          const y2 = oy - tip.y * len;
          ctx.strokeStyle = axis.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.fillStyle = axis.color;
          ctx.font = "600 11px system-ui, sans-serif";
          ctx.fillText(axis.label, x2 + 2, y2 + 3);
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
    const ox = canvas.width * 0.42;
    const oy = canvas.height * 0.58;
    const len = Math.min(canvas.width, canvas.height) * 0.34;
    let best: ChronicleOrbitViewName | null = null;
    let bestD = 18;
    for (const axis of AXIS) {
      const tip = axis.dir.clone().applyQuaternion(inv);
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
      <canvas
        ref={canvasRef}
        className="esi-tm-orbit__axes-gizmo"
        width={88}
        height={72}
        aria-label="World axes. Click X for Right, Y for Top, Z for Front."
        onClick={onCanvasClick}
      />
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
