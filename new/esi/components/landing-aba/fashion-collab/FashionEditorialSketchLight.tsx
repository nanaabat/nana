"use client";

import { useEffect, useRef, useState } from "react";
import rough from "roughjs";
import {
  DRAW_MS,
  HOLD_MS,
  pencilAt,
  renderEditorialSketch,
  SKETCH_H,
  SKETCH_W,
} from "@/lib/landing/fashion-editorial-sketch";

type Props = {
  className?: string;
};

/**
 * Three-figure editorial sketch — rough.js ink + watercolor washes,
 * drawn live on canvas like a fashion illustrator.
 */
export function FashionEditorialSketchLight({ className = "" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pencilRef = useRef<HTMLSpanElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);
  const startRef = useRef<number>(0);
  const [playing, setPlaying] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onMq = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onMq);
    return () => mq.removeEventListener("change", onMq);
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setPlaying(true);
      },
      { threshold: 0.3 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !playing) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = SKETCH_W * dpr;
    canvas.height = SKETCH_H * dpr;
    canvas.style.width = `${SKETCH_W}px`;
    canvas.style.height = `${SKETCH_H}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const rc = rough.canvas(canvas);

    if (reducedMotion) {
      renderEditorialSketch(rc, ctx, DRAW_MS, true);
      return;
    }

    startRef.current = performance.now();
    let stopped = false;
    const loopTotal = DRAW_MS + HOLD_MS;

    const frame = (now: number) => {
      if (stopped) return;
      const elapsed = now - startRef.current;
      const loopElapsed = elapsed % loopTotal;
      const drawElapsed = loopElapsed < DRAW_MS ? loopElapsed : DRAW_MS;

      renderEditorialSketch(rc, ctx, drawElapsed);

      const p = pencilAt(drawElapsed);
      const tip = pencilRef.current;
      if (tip) {
        tip.style.left = `${(p.x / SKETCH_W) * 100}%`;
        tip.style.top = `${(p.y / SKETCH_H) * 100}%`;
        tip.style.opacity = loopElapsed < DRAW_MS ? "0.7" : "0";
      }

      rafRef.current = requestAnimationFrame(frame);
    };

    rafRef.current = requestAnimationFrame(frame);
    return () => {
      stopped = true;
      cancelAnimationFrame(rafRef.current);
    };
  }, [playing, reducedMotion]);

  const sketching = playing && !reducedMotion;

  return (
    <div
      ref={wrapRef}
      className={`esi-fc-editorial-wrap${sketching ? " is-sketching" : ""}${className ? ` ${className}` : ""}`}
      aria-hidden
    >
      <canvas ref={canvasRef} className="esi-fc-paper__art esi-fc-editorial-canvas" />
      {sketching ? <span ref={pencilRef} className="esi-fc-editorial-pencil" /> : null}
    </div>
  );
}
