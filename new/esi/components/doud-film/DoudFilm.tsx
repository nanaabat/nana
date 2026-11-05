"use client";

import { useEffect, useRef, useState } from "react";
import { DOUD_FILM, type DoudFilmId } from "@/lib/doud-film/clips";
import { useDarkThemeMotion } from "@/lib/theme/use-dark-motion";

type Props = {
  clip: DoudFilmId;
  playId?: number;
  button?: boolean;
};

function paintOnce(canvas: HTMLCanvasElement, img: HTMLImageElement) {
  const width = img.naturalWidth || 512;
  const height = img.naturalHeight || 512;
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d");
  if (!pen) return;
  pen.clearRect(0, 0, width, height);
  pen.drawImage(img, 0, 0, width, height);
}

/** One frame of a transparent WebP. The element does not keep animating. */
function WebpStill({ src, className }: { src: string; className: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) paintOnce(canvas, img);
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  return <canvas ref={canvasRef} className={className} aria-hidden />;
}

/** Transparent Doud loop. Light theme holds one frame. Dark theme plays. */
export function DoudFilm({ clip, playId = 0, button = false }: Props) {
  const play = useDarkThemeMotion();
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  const className = button ? "esi-doud-film esi-doud-film--button" : "esi-doud-film";

  if (!play || reduced) {
    if (reduced && play) {
      return <img className={className} src={DOUD_FILM.poster} alt="" draggable={false} />;
    }
    return <WebpStill className={className} src={DOUD_FILM[clip]} />;
  }

  return (
    <img
      className={className}
      src={`${DOUD_FILM[clip]}?p=${playId}`}
      alt=""
      draggable={false}
    />
  );
}
