"use client";

import { useEffect, useRef, useState } from "react";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";
import "./doud-run.css";

const BEST_KEY = "doud-run-best";

type Phase = "idle" | "run" | "over";
type Kind = "pencil" | "ruler" | "node" | "note";

type Obstacle = { kind: Kind; x: number; w: number; h: number; passed: boolean };
type Moment = { x: number; y: number; r: number; taken: boolean };

type World = {
  phase: Phase;
  y: number;
  vy: number;
  bob: number;
  speed: number;
  distance: number;
  moments: number;
  spawnIn: number;
  overT: number;
  obstacles: Obstacle[];
  dots: Moment[];
  nextKind: number;
};

const KINDS: readonly Kind[] = ["pencil", "ruler", "node", "note"];

function readBest(): number {
  try {
    const n = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

function writeBest(score: number) {
  try {
    localStorage.setItem(BEST_KEY, String(score));
  } catch {
    /* private mode */
  }
}

function freshWorld(): World {
  return {
    phase: "idle",
    y: 0,
    vy: 0,
    bob: 0,
    speed: 240,
    distance: 0,
    moments: 0,
    spawnIn: 0.9,
    overT: 0,
    obstacles: [],
    dots: [],
    nextKind: 0,
  };
}

function scoreOf(world: World) {
  return Math.floor(world.distance / 16) + world.moments * 15;
}

function spawnObstacle(world: World, width: number) {
  const kind = KINDS[world.nextKind % KINDS.length];
  world.nextKind += 1;
  const size =
    kind === "pencil"
      ? { w: 16, h: 86 }
      : kind === "ruler"
        ? { w: 108, h: 16 }
        : kind === "node"
          ? { w: 34, h: 34 }
          : { w: 48, h: 44 };
  world.obstacles.push({ kind, x: width + 40, ...size, passed: false });
  if (world.nextKind % 2 === 0) {
    world.dots.push({
      x: width + 150,
      y: world.nextKind % 4 === 0 ? 96 : 46,
      r: 7,
      taken: false,
    });
  }
}

function hits(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function drawBlob(
  ctx: CanvasRenderingContext2D,
  x: number,
  footY: number,
  pearl: boolean,
  squash: number,
  bob: number,
) {
  const body = pearl ? "#f4f1ea" : "#2a2a2e";
  ctx.save();
  ctx.translate(x, footY + bob);
  ctx.scale(1 + squash * 0.24, 1 - squash * 0.42);
  ctx.beginPath();
  ctx.moveTo(0, -70);
  ctx.quadraticCurveTo(36, -46, 30, -16);
  ctx.quadraticCurveTo(24, 2, 8, -4);
  ctx.quadraticCurveTo(0, 8, -8, -4);
  ctx.quadraticCurveTo(-24, 2, -30, -16);
  ctx.quadraticCurveTo(-36, -46, 0, -70);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(-9, -38, 4.2, 5.2, 0, 0, Math.PI * 2);
  ctx.ellipse(8, -36, 4.2, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  if (pearl) {
    ctx.strokeStyle = "#2a2a2e";
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }
  ctx.restore();
}

function drawObstacle(ctx: CanvasRenderingContext2D, item: Obstacle, ground: number, ink: string) {
  const x = item.x;
  const y = ground - item.h;
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (item.kind === "pencil") {
    ctx.strokeRect(x + 4, y + 12, 8, item.h - 12);
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 12);
    ctx.lineTo(x + 12, y + 12);
    ctx.lineTo(x + 8, y);
    ctx.closePath();
    ctx.stroke();
  } else if (item.kind === "ruler") {
    ctx.strokeRect(x, y, item.w, item.h);
    for (let i = 8; i < item.w - 4; i += 10) {
      ctx.beginPath();
      ctx.moveTo(x + i, y);
      ctx.lineTo(x + i, y + (i % 20 === 8 ? 8 : 5));
      ctx.stroke();
    }
  } else if (item.kind === "node") {
    ctx.beginPath();
    ctx.arc(x + item.w / 2, y + item.h / 2, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y + 6);
    ctx.lineTo(x + item.w, y + item.h - 6);
    ctx.moveTo(x + 4, y + item.h);
    ctx.lineTo(x + item.w - 4, y);
    ctx.stroke();
  } else {
    ctx.strokeRect(x, y + 6, item.w, item.h - 6);
    ctx.beginPath();
    ctx.moveTo(x + item.w - 12, y + 6);
    ctx.lineTo(x + item.w, y + 18);
    ctx.lineTo(x + item.w - 12, y + 18);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

/** Endless runner. The mascot floats, jumps, and collects moment dots. */
export function DoudRun() {
  const theme = useEsiTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const [status, setStatus] = useState("Press space or tap to play");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const world = freshWorld();
    let best = readBest();
    let raf = 0;
    let last = performance.now();
    let running = true;

    const cssSize = () => {
      const rect = canvas.getBoundingClientRect();
      return { w: Math.max(280, rect.width), h: Math.max(160, rect.height) };
    };

    const paint = (now: number) => {
      if (!running) return;
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const { w, h } = cssSize();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.floor(w * dpr);
      const ph = Math.floor(h * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const pearl = themeRef.current === "dark";
      const ink = pearl ? "#f4f1ea" : "#2a2a2e";
      const ground = h * 0.72;
      const mx = w * 0.22;

      if (world.phase === "run") {
        world.speed = Math.min(520, 240 + world.distance * 0.035);
        world.distance += world.speed * dt;
        world.vy += 2400 * dt;
        world.y += world.vy * dt;
        if (world.y > 0) {
          world.y = 0;
          world.vy = 0;
        }
        world.bob = reduce ? 0 : Math.sin(now / 180) * 4;
        world.spawnIn -= dt;
        if (world.spawnIn <= 0) {
          spawnObstacle(world, w);
          world.spawnIn = Math.max(0.68, 1.35 - world.speed / 700);
        }
        for (const item of world.obstacles) item.x -= world.speed * dt;
        for (const dot of world.dots) dot.x -= world.speed * dt;
        world.obstacles = world.obstacles.filter((item) => item.x > -140);
        world.dots = world.dots.filter((dot) => dot.x > -20);

        const box = { x: mx - 18, y: ground - 64 + world.y, w: 36, h: 56 };
        for (const dot of world.dots) {
          if (dot.taken) continue;
          if (hits(box.x, box.y, box.w, box.h, dot.x - dot.r, ground - dot.y - dot.r, dot.r * 2, dot.r * 2)) {
            dot.taken = true;
            world.moments += 1;
          }
        }
        for (const item of world.obstacles) {
          const top = ground - item.h;
          if (hits(box.x, box.y, box.w, box.h, item.x + 4, top + 2, item.w - 8, item.h - 4)) {
            world.phase = "over";
            world.overT = 0;
            const score = scoreOf(world);
            if (score > best) {
              best = score;
              writeBest(best);
            }
            setStatus("Tap to play again");
          }
        }
      } else if (world.phase === "over") {
        world.overT = Math.min(1, world.overT + dt / (reduce ? 0.01 : 0.38));
        world.bob = 0;
      } else {
        world.bob = 0;
      }

      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = ink;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(16, ground);
      ctx.lineTo(w - 16, ground);
      ctx.stroke();
      ctx.globalAlpha = 1;

      for (const dot of world.dots) {
        if (dot.taken) continue;
        ctx.beginPath();
        ctx.arc(dot.x, ground - dot.y, dot.r, 0, Math.PI * 2);
        ctx.fillStyle = ink;
        ctx.fill();
      }
      for (const item of world.obstacles) drawObstacle(ctx, item, ground, ink);

      const squash = world.phase === "over" ? world.overT : 0;
      drawBlob(ctx, mx, ground + world.y, pearl, squash, world.y < 0 ? 0 : world.bob);

      const font = getComputedStyle(canvas).fontFamily || "system-ui, sans-serif";
      ctx.fillStyle = ink;
      ctx.font = `560 20px ${font}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      const score = scoreOf(world);
      ctx.fillText(String(score), 18, 16);
      ctx.globalAlpha = 0.62;
      ctx.font = `500 13px ${font}`;
      ctx.fillText(`best ${best}`, 18, 40);
      ctx.globalAlpha = 1;

      const line = world.phase === "over" ? "Tap to play again" : world.phase === "idle" ? "Press space or tap to play" : "";
      if (line) {
        ctx.font = `500 15px ${font}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(line, w / 2, h - 12);
      }

      raf = requestAnimationFrame(paint);
    };

    const jump = () => {
      if (world.phase === "idle") {
        world.phase = "run";
        world.vy = -520;
        setStatus("Playing");
        return;
      }
      if (world.phase === "over") {
        const next = freshWorld();
        next.phase = "run";
        next.nextKind = world.nextKind;
        Object.assign(world, next);
        setStatus("Playing");
        return;
      }
      if (world.y === 0) world.vy = -520;
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== " " && event.key !== "ArrowUp") return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      event.preventDefault();
      if (event.repeat) return;
      jump();
    };

    const onPointer = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      canvas.focus({ preventScroll: true });
      jump();
    };

    raf = requestAnimationFrame(paint);
    window.addEventListener("keydown", onKey);
    canvas.addEventListener("pointerdown", onPointer);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      canvas.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  return (
    <div className="doud-run__stage">
      <canvas ref={canvasRef} tabIndex={0} role="application" aria-label="Play with Doud" aria-describedby="doud-run-status" />
      <p id="doud-run-status" className="doud-run__status" aria-live="polite">
        {status}
      </p>
    </div>
  );
}

export function DoudRunSection() {
  return (
    <section className="doud-run" id="play-with-doud" aria-labelledby="play-with-doud-title">
      <h2 id="play-with-doud-title">Play with Doud</h2>
      <DoudRun />
    </section>
  );
}
