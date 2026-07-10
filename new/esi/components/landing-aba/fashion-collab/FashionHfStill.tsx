"use client";

import type { CSSProperties } from "react";

type Variant = "dresses" | "shoes" | "complete";

const SRC: Record<Variant, string> = {
  dresses: "/product/fashion-merge/01-collection-dresses.png?v=clear1",
  shoes: "/product/fashion-merge/02-james-shoes.png?v=clear1",
  complete: "/product/fashion-merge/04-complete-looks.png?v=clear1",
};

type Props = {
  variant: Variant;
  /** 0–1 sketch reveal progress */
  progress?: number;
  fit?: boolean;
  className?: string;
  style?: CSSProperties;
};

/**
 * Higgsfield-designed couture stills inside site device chrome.
 * Clip-path reveal simulates sketching stroke-by-stroke top to bottom.
 */
export function FashionHfStill({
  variant,
  progress = 1,
  fit = false,
  className = "",
  style,
}: Props) {
  const p = Math.max(0, Math.min(1, progress));
  const sketching = p > 0.02 && p < 0.98;
  const reveal = {
    ...style,
    "--hf-reveal": String(p),
  } as CSSProperties;

  return (
    <div
      className={`esi-fc-editorial-wrap esi-fc-hf-still esi-fc-hf-still--${variant}${fit ? " esi-fc-hf-still--fit" : ""}${sketching ? " is-sketching" : ""}${className ? ` ${className}` : ""}`}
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
      {sketching ? (
        <span
          className="esi-fc-editorial-pencil esi-fc-hf-still__pencil"
          style={{ top: `calc(${p * 92}% + 4%)` }}
        />
      ) : null}
    </div>
  );
}
