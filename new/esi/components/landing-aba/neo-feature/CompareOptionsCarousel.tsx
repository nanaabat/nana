"use client";

import { GAME_WORLD_MEDIA } from "@/lib/product/game-world-media";
import type { CSSProperties } from "react";

const OPTIONS = [
  {
    id: "keep",
    label: "Ship golden hour",
    sub: "Warm final look",
    kind: "single" as const,
    src: GAME_WORLD_MEDIA.posters.final,
  },
  {
    id: "merge",
    label: "Compare looks",
    sub: "Same shot · two finals",
    kind: "split" as const,
    left: GAME_WORLD_MEDIA.posters.final,
    right: GAME_WORLD_MEDIA.posters.finalSnow,
  },
  {
    id: "ship",
    label: "Ship snow pass",
    sub: "Cold final look",
    kind: "single" as const,
    src: GAME_WORLD_MEDIA.posters.finalSnow,
  },
] as const;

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
                {opt.kind === "split" ? (
                  <div className="esi-neo-carousel__split">
                    <img className="esi-neo-carousel__card-media" src={opt.left} alt="" draggable={false} />
                    <img className="esi-neo-carousel__card-media" src={opt.right} alt="" draggable={false} />
                  </div>
                ) : (
                  <img className="esi-neo-carousel__card-media" src={opt.src} alt="" draggable={false} />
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
