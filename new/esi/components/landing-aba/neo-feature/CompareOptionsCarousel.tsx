"use client";

import { FloatingIsle2DScene } from "@/components/landing-aba/fashion-collab/FloatingIsle2DScene";
import type { CSSProperties } from "react";

const OPTIONS = [
  { id: "keep", label: "Keep v40", sub: "Ship the classic build", variant: "v40" as const },
  { id: "merge", label: "Merge", sub: "Combine both worlds", variant: "split" as const },
  { id: "ship", label: "Ship v80", sub: "Go with the new line", variant: "v80" as const },
];

type Props = {
  slide: number;
  visible: number;
};

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

export function CompareOptionsCarousel({ slide, visible }: Props) {
  const v = clamp01(visible);

  return (
    <div
      className="esi-neo-carousel"
      style={{ "--neo-carousel-vis": v, "--neo-carousel-slide": slide } as CSSProperties}
      aria-hidden={v < 0.05}
    >
      <p className="esi-neo-carousel__label">Compare options</p>
      <div className="esi-neo-carousel__track">
        {OPTIONS.map((opt, i) => {
          const offset = i - slide;
          const abs = Math.abs(offset);
          return (
            <div
              key={opt.id}
              className={[
                "esi-neo-carousel__card",
                abs < 0.55 ? "is-center" : "",
                opt.id === "merge" ? "is-merge" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              style={
                {
                  "--card-offset": offset,
                  "--card-abs": abs,
                } as CSSProperties
              }
            >
              <div className="esi-neo-carousel__card-preview">
                {opt.variant === "split" ? (
                  <div className="esi-neo-carousel__split">
                    <FloatingIsle2DScene variant="v40" />
                    <FloatingIsle2DScene variant="v80" />
                  </div>
                ) : (
                  <FloatingIsle2DScene variant={opt.variant} />
                )}
              </div>
              <div className="esi-neo-carousel__card-copy">
                <span className="esi-neo-carousel__card-title">{opt.label}</span>
                <span className="esi-neo-carousel__card-sub">{opt.sub}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="esi-neo-carousel__dots" aria-hidden>
        {OPTIONS.map((opt, i) => (
          <span
            key={opt.id}
            className={Math.abs(i - slide) < 0.45 ? "is-active" : ""}
          />
        ))}
      </div>
    </div>
  );
}
