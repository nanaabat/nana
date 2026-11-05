"use client";

import { useEffect, useRef, useState } from "react";
import { DOUD_FILM, type DoudFilmId } from "@/lib/doud-film/clips";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";
import { useMarketingStill } from "@/lib/theme/use-marketing-still";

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
  const marketingStill = useMarketingStill();
  const theme = useEsiTheme();
  const [ready, setReady] = useState(false);

  useEffect(() => setReady(true), []);

  const still = !ready || marketingStill;
  const className = button ? "esi-doud-film esi-doud-film--button" : "esi-doud-film";

  if (still && ready && theme === "dark") {
    return <img className={className} src={DOUD_FILM.poster} alt="" draggable={false} />;
  }
  if (still) {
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
