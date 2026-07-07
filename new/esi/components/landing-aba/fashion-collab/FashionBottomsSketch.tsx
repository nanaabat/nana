"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  BOTTOMS_DRAW_MS,
  bottomsPencilAt,
  renderBottomsSketch,
  SKETCH_H,
  SKETCH_W,
} from "@/lib/landing/fashion-bottoms-sketch";
import { setupFashionCanvas } from "@/lib/landing/fashion-sketch-canvas";
import type { CSSProperties } from "react";

type Props = {
  /** 0–1 scroll-driven draw. */
  scrollProgress?: number;
  /** Scale canvas to fit parent (James's monitor screen). */
  fit?: boolean;
  className?: string;
  style?: CSSProperties;
};

/** Paired bottoms — scroll-driven on James's desktop. */
export function FashionBottomsSketch({
  scrollProgress = 0,
  fit = false,
  className = "",
  style,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pencilRef = useRef<HTMLSpanElement>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onMq = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onMq);
    return () => mq.removeEventListener("change", onMq);
  }, []);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const setup = setupFashionCanvas(canvas, SKETCH_W, SKETCH_H, fit);
    if (!setup) return;

    const progress = reducedMotion ? 1 : scrollProgress;
    const elapsed = progress * BOTTOMS_DRAW_MS;
    renderBottomsSketch(setup.rc, setup.ctx, elapsed, reducedMotion);

    const tip = pencilRef.current;
    if (tip) {
      if (progress > 0.02 && progress < 0.98 && !reducedMotion) {
        const p = bottomsPencilAt(elapsed);
        tip.style.left = `${(p.x / SKETCH_W) * 100}%`;
        tip.style.top = `${(p.y / SKETCH_H) * 100}%`;
        tip.style.opacity = "0.7";
      } else {
        tip.style.opacity = "0";
      }
    }
  }, [scrollProgress, fit, reducedMotion]);

  const sketching = scrollProgress > 0.02 && scrollProgress < 0.98 && !reducedMotion;

  return (
    <div
      className={`esi-fc-editorial-wrap esi-fc-editorial-wrap--bottoms${sketching ? " is-sketching" : ""}${className ? ` ${className}` : ""}`}
      style={style}
      aria-hidden
    >
      <div className={fit ? "esi-fc-sketch-fit" : undefined}>
        <canvas ref={canvasRef} className="esi-fc-paper__art esi-fc-editorial-canvas" />
      </div>
      <span ref={pencilRef} className="esi-fc-editorial-pencil" />
    </div>
  );
}

