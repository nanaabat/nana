"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  SHOES_DRAW_MS,
  renderShoesSketch,
  shoesPencilAt,
  SKETCH_H,
  SKETCH_W,
} from "@/lib/landing/fashion-shoes-sketch";
import { setupFashionCanvas } from "@/lib/landing/fashion-sketch-canvas";
import { useEsiSketchDark } from "@/lib/landing/use-esi-sketch-dark";
import type { CSSProperties } from "react";

type Props = {
  scrollProgress?: number;
  fit?: boolean;
  className?: string;
  style?: CSSProperties;
};

/** James sketches couture shoes — large hero stilettos / platforms / pumps. v2 */
export function FashionShoesSketch({
  scrollProgress = 0,
  fit = false,
  className = "",
  style,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pencilRef = useRef<HTMLSpanElement>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const sketchDark = useEsiSketchDark();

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
    const elapsed = progress * SHOES_DRAW_MS;
    renderShoesSketch(setup.rc, setup.ctx, elapsed, reducedMotion);

    const tip = pencilRef.current;
    if (tip) {
      if (progress > 0.02 && progress < 0.98 && !reducedMotion) {
        const p = shoesPencilAt(elapsed);
        tip.style.left = `${(p.x / SKETCH_W) * 100}%`;
        tip.style.top = `${(p.y / SKETCH_H) * 100}%`;
        tip.style.opacity = "0.7";
      } else {
        tip.style.opacity = "0";
      }
    }
  }, [scrollProgress, fit, reducedMotion, sketchDark]);

  const sketching = scrollProgress > 0.02 && scrollProgress < 0.98 && !reducedMotion;

  return (
    <div
      className={`esi-fc-editorial-wrap esi-fc-editorial-wrap--shoes${sketching ? " is-sketching" : ""}${className ? ` ${className}` : ""}`}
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

/** @deprecated use FashionShoesSketch */
export const FashionBottomsSketch = FashionShoesSketch;
