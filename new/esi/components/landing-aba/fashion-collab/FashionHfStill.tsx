"use client";

import type { CSSProperties } from "react";

type Variant = "dresses" | "shoes" | "complete";

const SRC: Record<Variant, string> = {
  dresses: "/product/fashion-merge/01-collection-dresses.png",
  shoes: "/product/fashion-merge/02-james-shoes.png",
  complete: "/product/fashion-merge/04-complete-looks.png",
};

type Props = {
  variant: Variant;
  /** 0–1 reveal (draw / transfer). */
  progress?: number;
  fit?: boolean;
  className?: string;
  style?: CSSProperties;
};

/**
 * High-fashion stills inside the existing device choreography.
 * Reveal uses clip-path so scroll still “draws” the sketch.
 */
export function FashionHfStill({
  variant,
  progress = 1,
  fit = false,
  className = "",
  style,
}: Props) {
  const p = Math.max(0, Math.min(1, progress));
  const reveal = {
    ...style,
    "--hf-reveal": String(p),
  } as CSSProperties;

  return (
    <div
      className={`esi-fc-editorial-wrap esi-fc-hf-still esi-fc-hf-still--${variant}${fit ? " esi-fc-hf-still--fit" : ""}${className ? ` ${className}` : ""}`}
      style={reveal}
      aria-hidden
    >
      <div className={fit ? "esi-fc-sketch-fit" : undefined}>
        <img
          className="esi-fc-paper__art esi-fc-hf-still__img"
          src={SRC[variant]}
          alt=""
          draggable={false}
        />
      </div>
    </div>
  );
}
