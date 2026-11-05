"use client";

import { useEffect, useRef, useState } from "react";
import "@/components/doud-film/doud-film.css";
import { useDarkThemeMotion } from "@/lib/theme/use-dark-motion";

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

function holdFrame(video: HTMLVideoElement) {
  const duration = Number.isFinite(video.duration) ? video.duration : 0;
  const at = duration > 0.3 ? Math.min(0.45, duration * 0.25) : 0;
  const park = () => video.pause();
  if (at > 0.05) {
    video.addEventListener("seeked", park, { once: true });
    try {
      video.currentTime = at;
    } catch {
      park();
    }
    return;
  }
  park();
}

/** VP9 alpha clip. Light theme holds one frame. Dark theme plays. */
export function TransparentDoudClip({ kind, playId = 0, framed = false }: Props) {
  const play = useDarkThemeMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [mode, setMode] = useState<"probe" | "webm" | "webp">("probe");
  const file = CLIPS[kind];
  const rootClass = framed ? "esi-doud-clip esi-doud-clip--frame" : "esi-doud-clip";

  useEffect(() => {
    if (!play) return;
    setMode("probe");
    const video = videoRef.current;
    if (!video) return;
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
  }, [kind, play, playId]);

  if (!play) {
    return (
      <span className={rootClass}>
        <video
          className="esi-doud-clip__media"
          src={file.webm}
          muted
          playsInline
          preload="auto"
          aria-hidden
          onLoadedData={(event) => holdFrame(event.currentTarget)}
        />
      </span>
    );
  }

  return (
    <span className={rootClass}>
      <video
        key={`${kind}-webm-${playId}`}
        ref={videoRef}
        className={mode === "webm" ? "esi-doud-clip__media" : "esi-doud-clip__probe"}
        src={`${file.webm}?p=${playId}`}
        muted
        playsInline
        autoPlay
        loop
        preload="auto"
        aria-hidden
      />
      {mode === "webp" ? (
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
