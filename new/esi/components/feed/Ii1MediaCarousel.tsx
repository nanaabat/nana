"use client";

import { useState, type ReactNode } from "react";
import { Ii1FeedVideo } from "@/components/feed/Ii1FeedVideo";
import type { Ii1MediaStep } from "@/lib/morpho/post-formats";
import { focalForLook, ii1FocalStyle } from "@/lib/morpho/media-focal";

type Props = {
  slides: Ii1MediaStep[];
  aspectClassName?: string;
  alt: string;
  /** Chronicle hug: report intrinsic media size so the card can shrink to the image. */
  onNaturalSize?: (width: number, height: number) => void;
};

export function Ii1MediaCarousel({ slides, alt, onNaturalSize }: Props) {
  const [index, setIndex] = useState(0);
  const safe = Math.min(Math.max(0, index), Math.max(0, slides.length - 1));
  const current = slides[safe];

  if (!current) return null;
  if (slides.length === 1) {
    return renderSlide(current, alt, true, onNaturalSize);
  }

  return (
    <div className="ii1-carousel">
      <div className="ii1-carousel__stage">{renderSlide(current, alt, true, onNaturalSize)}</div>
      <div className="ii1-carousel__nav">
        <button
          type="button"
          className="ii1-carousel__btn"
          aria-label="Previous slide"
          disabled={safe <= 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
        >
          ‹
        </button>
        <div className="ii1-carousel__dots" role="tablist" aria-label="Slides">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={i === safe}
              className={`ii1-carousel__dot${i === safe ? " is-on" : ""}`}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
        <button
          type="button"
          className="ii1-carousel__btn"
          aria-label="Next slide"
          disabled={safe >= slides.length - 1}
          onClick={() => setIndex((i) => Math.min(slides.length - 1, i + 1))}
        >
          ›
        </button>
      </div>
      <p className="ii1-carousel__count">
        {safe + 1} / {slides.length}
      </p>
    </div>
  );
}

function renderSlide(
  slide: Ii1MediaStep,
  alt: string,
  active: boolean,
  onNaturalSize?: (width: number, height: number) => void,
): ReactNode {
  if (slide.mediaKind === "video" && slide.url) {
    return <Ii1FeedVideo src={slide.url} className="ii1-post__visual" active={active} />;
  }
  if (slide.url) {
    const style = ii1FocalStyle(focalForLook(slide, "single"));
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={slide.url}
        alt={slide.label ?? alt}
        className="ii1-post__visual"
        style={style}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            onNaturalSize?.(img.naturalWidth, img.naturalHeight);
          }
        }}
      />
    );
  }
  return null;
}
