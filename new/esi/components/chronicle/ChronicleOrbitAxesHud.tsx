"use client";

import { useEffect, useRef, useState } from "react";
import type { PerspectiveCamera } from "three";
import { Quaternion, Vector3 } from "three";
import {
  CHRONICLE_ORBIT_VIEWS,
  chronicleOrbitViewPose,
  type ChronicleOrbitViewName,
} from "@/lib/chronicle/chronicle-orbit-rig";

export type ChronicleOrbitRig = {
  camera: PerspectiveCamera;
  applyView: (name: ChronicleOrbitViewName) => void;
};

type Props = {
  rigRef: { current: ChronicleOrbitRig | null };
};

const GIZMO_W = 168;
const GIZMO_H = 124;

/** Positive tip is the lettered end. The short opposite tip opens the facing view. */
const TIPS: {
  id: Exclude<ChronicleOrbitViewName, "perspective">;
  dir: Vector3;
  axis: "x" | "y" | "z";
  letter: string;
  positive: boolean;
}[] = [
  { id: "right", dir: new Vector3(1, 0, 0), axis: "x", letter: "X", positive: true },
  { id: "left", dir: new Vector3(-1, 0, 0), axis: "x", letter: "", positive: false },
  { id: "back", dir: new Vector3(0, 1, 0), axis: "y", letter: "Y", positive: true },
  { id: "front", dir: new Vector3(0, -1, 0), axis: "y", letter: "", positive: false },
  { id: "top", dir: new Vector3(0, 0, 1), axis: "z", letter: "Z", positive: true },
];

const VIEW_LABEL: Record<Exclude<ChronicleOrbitViewName, "perspective">, string> = {
  right: "Right",
  left: "Left",
  back: "Back",
  front: "Front",
  top: "Top",
};

const SPAN: Record<ChronicleOrbitViewName, string> = {
  perspective: "is-wide",
  top: "is-third",
  front: "is-third",
  back: "is-third",
  left: "is-pair",
  right: "is-pair",
};

const _inv = new Quaternion();
const _tip = new Vector3();
const _dir = new Vector3();
const _up = new Vector3();
const _poseDir = new Vector3();
const _poseUp = new Vector3();

function axisColor(style: CSSStyleDeclaration, axis: "x" | "y" | "z"): string {
  const value = style.getPropertyValue(`--esi-axis-${axis}`).trim();
  if (axis === "x") return value || "#c23b3b";
  if (axis === "y") return value || "#1c7a3e";
  return value || "#1d64b0";
}

function alignedView(camera: PerspectiveCamera): ChronicleOrbitViewName | null {
  if (camera.position.lengthSq() < 1e-8) return null;
  _dir.copy(camera.position).normalize();
  _up.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
  for (const item of CHRONICLE_ORBIT_VIEWS) {
    const pose = chronicleOrbitViewPose(item.id, 1);
    _poseDir.set(pose.position[0], pose.position[1], pose.position[2]).normalize();
    _poseUp.set(pose.up[0], pose.up[1], pose.up[2]).normalize();
    if (_dir.dot(_poseDir) > 0.985 && _up.dot(_poseUp) > 0.95) return item.id;
  }
  return null;
}

type Projected = {
  id: (typeof TIPS)[number]["id"];
  axis: "x" | "y" | "z";
  letter: string;
  positive: boolean;
  x: number;
  y: number;
  z: number;
};

function projectTips(camera: PerspectiveCamera, w: number, h: number): Projected[] {
  _inv.copy(camera.quaternion).invert();
  const ox = w * 0.5;
  const oy = h * 0.54;
  const len = Math.min(w, h) * 0.36;
  const out: Projected[] = [];
  for (const tip of TIPS) {
    _tip.copy(tip.dir).applyQuaternion(_inv);
    const reach = tip.positive ? len : len * 0.62;
    out.push({
      id: tip.id,
      axis: tip.axis,
      letter: tip.letter,
      positive: tip.positive,
      x: ox + _tip.x * reach,
      y: oy - _tip.y * reach,
      z: _tip.z,
    });
  }
  out.sort((a, b) => a.z - b.z);
  return out;
}

/** Corner triad. Click an axis end for that standard view. Z is up. */
export function ChronicleOrbitAxesHud({ rigRef }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hoverRef = useRef<(typeof TIPS)[number]["id"] | null>(null);
  const holdUntil = useRef(0);
  const [view, setView] = useState<ChronicleOrbitViewName | null>("perspective");

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let frame = 0;
    let alive = true;
    const draw = () => {
      if (!alive) return;
      const camera = rigRef.current?.camera;
      const w = canvas.width;
      const h = canvas.height;
      const style = getComputedStyle(canvas.parentElement ?? canvas);
      const ink = style.getPropertyValue("--esi-axis-ink").trim() || "#1c1917";
      const muted = style.getPropertyValue("--esi-axis-muted").trim() || "#78716c";
      ctx.clearRect(0, 0, w, h);
      const ox = w * 0.5;
      const oy = h * 0.54;

      if (camera) {
        if (performance.now() >= holdUntil.current) {
          const matched = alignedView(camera);
          setView((prev) => (prev === matched ? prev : matched));
        }
        const tips = projectTips(camera, w, h);
        const colors = {
          x: axisColor(style, "x"),
          y: axisColor(style, "y"),
          z: axisColor(style, "z"),
        };
        const hover = hoverRef.current;

        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(ox, oy, 2.4, 0, Math.PI * 2);
        ctx.fill();

        for (const tip of tips) {
          const hot = hover === tip.id;
          const facing = tip.z >= 0;
          ctx.strokeStyle = colors[tip.axis];
          ctx.globalAlpha = facing ? 1 : 0.42;
          ctx.lineWidth = hot ? 3.4 : tip.positive ? 2.4 : 1.5;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(tip.x, tip.y);
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.fillStyle = colors[tip.axis];
          ctx.globalAlpha = facing ? 1 : 0.55;
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, hot ? 6.5 : tip.positive ? 4.2 : 3.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          if (hot) {
            ctx.strokeStyle = ink;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.arc(tip.x, tip.y, 9, 0, Math.PI * 2);
            ctx.stroke();
          }
          if (tip.letter && (facing || hot)) {
            ctx.font = "600 13px system-ui, sans-serif";
            ctx.fillStyle = colors[tip.axis];
            ctx.fillText(tip.letter, tip.x + 7, tip.y + 4);
          }
          if (hot) {
            const label = VIEW_LABEL[tip.id];
            ctx.font = "600 11px system-ui, sans-serif";
            const tw = ctx.measureText(label).width;
            let tx = tip.x + 8;
            let ty = tip.y - 10;
            if (tx + tw > w - 4) tx = tip.x - tw - 8;
            if (ty < 12) ty = tip.y + 16;
            ctx.fillStyle = muted;
            ctx.fillText(label, tx, ty);
          }
        }
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
    };
  }, [rigRef]);

  function choose(name: ChronicleOrbitViewName) {
    const rig = rigRef.current;
    if (!rig) return;
    rig.applyView(name);
    setView(name);
    holdUntil.current = performance.now() + 380;
  }

  function pickTip(event: { clientX: number; clientY: number }) {
    const canvas = canvasRef.current;
    const camera = rigRef.current?.camera;
    if (!canvas || !camera) return null;
    const rect = canvas.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((event.clientY - rect.top) / rect.height) * canvas.height;
    let best: Projected | null = null;
    for (const tip of projectTips(camera, canvas.width, canvas.height)) {
      const d = Math.hypot(px - tip.x, py - tip.y);
      if (d > 18) continue;
      if (!best || tip.z > best.z) best = tip;
    }
    return best?.id ?? null;
  }

  return (
    <div className="esi-tm-orbit__axes">
      <p className="esi-tm-orbit__axes-title">View</p>
      <canvas
        ref={canvasRef}
        className="esi-tm-orbit__axes-gizmo"
        width={GIZMO_W}
        height={GIZMO_H}
        aria-label="World axes, Z up. Click X for Right, the other end of X for Left, Y for Back, the other end of Y for Front, Z for Top."
        onPointerMove={(event) => {
          hoverRef.current = pickTip(event);
        }}
        onPointerLeave={() => {
          hoverRef.current = null;
        }}
        onClick={(event) => {
          const id = pickTip(event);
          if (id) choose(id);
        }}
      />
      <div className="esi-tm-orbit__views" role="group" aria-label="Standard views">
        {CHRONICLE_ORBIT_VIEWS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={[SPAN[item.id], view === item.id ? "is-on" : ""].filter(Boolean).join(" ")}
            aria-pressed={view === item.id}
            onClick={() => choose(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
