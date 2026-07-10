"use client";

import { CHAPTER_STILLS } from "@/lib/product/chapter-stills";
import type { ChapterId } from "@/lib/copy/chapters";
import { useEffect, useRef, useState } from "react";

type Props = {
  chapterId: ChapterId;
  active?: boolean;
  className?: string;
};

/**
 * iPad screen media: Seedance explain loop when available, else still.
 * Falls back silently if the mp4 is missing.
 */
export function ChapterCadMedia({ chapterId, active = true, className = "" }: Props) {
  const media = CHAPTER_STILLS[chapterId];
  const videoRef = useRef<HTMLVideoElement>(null);
  const [useVideo, setUseVideo] = useState(Boolean(media.video));

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !useVideo) return;
    if (active) {
      void el.play().catch(() => setUseVideo(false));
    } else {
      el.pause();
      el.currentTime = 0;
    }
  }, [active, useVideo, chapterId]);

  return (
    <div className={`esi-chapter-cad-media ${className}`.trim()} aria-hidden>
      {useVideo && media.video ? (
        <video
          ref={videoRef}
          className="esi-chapter-cad-media__video"
          src={media.video}
          poster={media.src}
          muted
          loop
          playsInline
          preload="metadata"
          onError={() => setUseVideo(false)}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="esi-chapter-cad-media__img" src={media.src} alt="" draggable={false} />
      )}
    </div>
  );
}
