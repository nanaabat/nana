"use client";

import { useEffect, useRef, useState } from "react";
import "@/components/doud-film/doud-film.css";
import { useMarketingStill } from "@/lib/theme/use-marketing-still";

export type TransparentClipKind = "travel" | "rewind" | "forward";

const CLIPS: Record<TransparentClipKind, { webm: string; webp: string }> = {
  travel: {
    webm: "/doud-clips/doud-time-travel.webm",
    webp: "/doud-clips/doud-time-travel.webp",
  },
  rewind: {
    webm: "/doud-clips/doud-rewind.webm",
    webp: "/doud-clips/doud-rewind.webp",
  },
  forward: {
    webm: "/doud-clips/doud-fast-forward.webm",
    webp: "/doud-clips/doud-fast-forward.webp",
  },
};

/** Shared still when a browser cannot paint the paused WebM's first frame. */
const STILL_POSTER = "/doud-film/poster.png";

type Props = {
  kind: TransparentClipKind;
  playId?: number;
  /** Full square on a page. Inside the Time Machine dial, the clip fills the hub. */
  framed?: boolean;
};

function cornerIsClear(video: HTMLVideoElement) {
  const sample = document.createElement("canvas");
  sample.width = 4;
  sample.height = 4;
  const pen = sample.getContext("2d", { willReadFrequently: true });
  if (!pen || video.videoWidth < 2) return false;
  pen.clearRect(0, 0, 4, 4);
  pen.drawImage(video, 0, 0, 4, 4);
  const pixel = pen.getImageData(0, 0, 1, 1).data;
  return pixel[3] < 16;
}

/** VP9 alpha clip. Light theme holds a still frame. Dark theme plays. */
export function TransparentDoudClip({ kind, playId = 0, framed = false }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const still = useMarketingStill();
  const [mode, setMode] = useState<"probe" | "webm" | "webp" | "poster">(still ? "poster" : "probe");
  const file = CLIPS[kind];

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (still) {
      setMode("poster");
      let cancelled = false;
      const freeze = () => {
        if (cancelled) return;
        video.pause();
        if (video.currentTime > 0) {
          try {
            video.currentTime = 0;
          } catch {
            /* metadata may not be ready for a seek yet */
          }
        }
        if (video.videoWidth >= 2 && cornerIsClear(video)) setMode("webm");
      };
      video.addEventListener("loadeddata", freeze);
      freeze();
      return () => {
        cancelled = true;
        video.removeEventListener("loadeddata", freeze);
      };
    }

    setMode("probe");
    let cancelled = false;
    const decide = () => {
      if (cancelled || video.videoWidth < 2) return;
      setMode(cornerIsClear(video) ? "webm" : "webp");
    };
    video.addEventListener("loadeddata", decide);
    void video.play().catch(() => undefined);
    return () => {
      cancelled = true;
      video.removeEventListener("loadeddata", decide);
    };
  }, [kind, playId, still]);

  const rootClass = framed ? "esi-doud-clip esi-doud-clip--frame" : "esi-doud-clip";
  const showFrame = mode === "webm";

  return (
    <span className={rootClass}>
      <video
        key={still ? `${kind}-still` : `${kind}-webm-${playId}`}
        ref={videoRef}
        className={showFrame ? "esi-doud-clip__media" : "esi-doud-clip__probe"}
        src={still ? file.webm : `${file.webm}?p=${playId}`}
        poster={still ? STILL_POSTER : undefined}
        muted
        playsInline
        autoPlay={!still}
        loop={!still}
        preload="auto"
        aria-hidden
      />
      {still && !showFrame ? (
        <img className="esi-doud-clip__media" src={STILL_POSTER} alt="" draggable={false} />
      ) : null}
      {!still && mode === "webp" ? (
        <img
          key={`${kind}-webp-${playId}`}
          className="esi-doud-clip__media"
          src={`${file.webp}?p=${playId}`}
          alt=""
          draggable={false}
        />
      ) : null}
    </span>
  );
}
