"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { SHOES_DRAW_MS } from "@/lib/landing/fashion-shoes-sketch";
import { DRAW_MS, SKETCH_H, SKETCH_W } from "@/lib/landing/fashion-editorial-sketch-dark";
import { renderMergedCollection } from "@/lib/landing/fashion-merged-sketch-dark";
import { setupFashionCanvas } from "@/lib/landing/fashion-sketch-canvas";
import { useEsiSketchDark } from "@/lib/landing/use-esi-sketch-dark";
import type { CSSProperties } from "react";

type Props = {
  merge: number;
  fit?: boolean;
  className?: string;
  style?: CSSProperties;
};

export function FashionMergedSketchDark({ merge, fit = false, className = "", style }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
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
    const m = reducedMotion ? 1 : merge;
    renderMergedCollection(setup.rc, setup.ctx, DRAW_MS, SHOES_DRAW_MS, m, reducedMotion || m >= 1);
  }, [merge, fit, reducedMotion, sketchDark]);

  return (
    <div
      className={`esi-fc-editorial-wrap esi-fc-editorial-wrap--merged${className ? ` ${className}` : ""}`}
      style={style}
      aria-hidden
    >
      <div className={fit ? "esi-fc-sketch-fit" : undefined}>
        <canvas ref={canvasRef} className="esi-fc-paper__art esi-fc-editorial-canvas" />
      </div>
    </div>
  );
}
