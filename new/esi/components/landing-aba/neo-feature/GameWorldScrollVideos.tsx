"use client";

import { GAME_WORLD_MEDIA } from "@/lib/product/game-world-media";
import { useLayoutEffect, useRef, type CSSProperties } from "react";

type Props = {
  /** Full neo-feature sticky progress 0..1 */
  progress: number;
  screenOn: number;
  scrub: number;
  compare: number;
};

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function seg(progress: number, a: number, b: number) {
  return clamp01((progress - a) / (b - a));
}

type Clip = {
  key: "scrub" | "mid" | "compare";
  src: string;
  poster: string;
  /** Local 0..1 playhead inside this clip */
  playhead: number;
  /** Opacity for crossfade */
  opacity: number;
};

/**
 * Map neo scroll progress → which Higgsfield clip is visible and where
 * its playhead sits. Scrub morph first, mid beat, then compare wipe.
 */
function resolveClips(progress: number, scrub: number, compare: number): Clip[] {
  const p = clamp01(progress);
  const s = clamp01(scrub);
  const c = clamp01(compare);

  /* Hold v40 at start of scrub clip, then scrub through morph, hold v80. */
  const scrubHead = s < 0.04 ? 0 : s > 0.92 ? 1 : (s - 0.04) / 0.88;
  const midHead = clamp01((s - 0.35) / 0.45);
  const compareHead = c < 0.08 ? 0 : c > 0.92 ? 1 : (c - 0.08) / 0.84;

  /* Keep scrub clip visible from first sticky frame so the section is never blank. */
  const scrubOpacity = clamp01(1 - seg(p, 0.5, 0.6));
  const midOpacity = clamp01(seg(p, 0.34, 0.42) * (1 - seg(p, 0.5, 0.58)));
  const compareOpacity = clamp01(seg(p, 0.52, 0.62));

  return [
    {
      key: "scrub",
      src: GAME_WORLD_MEDIA.videos.scrub,
      poster: GAME_WORLD_MEDIA.posters.v40,
      playhead: scrubHead,
      opacity: Math.max(scrubOpacity, midOpacity > 0.2 ? scrubOpacity * 0.35 : scrubOpacity),
    },
    {
      key: "mid",
      src: GAME_WORLD_MEDIA.videos.scrubMid,
      poster: GAME_WORLD_MEDIA.posters.scrub,
      playhead: midHead,
      opacity: midOpacity,
    },
    {
      key: "compare",
      src: GAME_WORLD_MEDIA.videos.compare,
      poster: GAME_WORLD_MEDIA.posters.compare,
      playhead: compareHead,
      opacity: compareOpacity,
    },
  ];
}

function syncVideo(el: HTMLVideoElement | null, playhead: number, active: boolean) {
  if (!el || !active) return;
  const apply = () => {
    if (!Number.isFinite(el.duration) || el.duration <= 0) return;
    const next = playhead * el.duration;
    if (Math.abs(el.currentTime - next) > 0.033) {
      try {
        el.currentTime = next;
      } catch {
        /* ignore seek before ready */
      }
    }
  };
  if (el.readyState >= 1) apply();
  else el.addEventListener("loadedmetadata", apply, { once: true });
}

/**
 * Scroll-scrubbed Higgsfield game-world videos inside the neo feature.
 * Videos already include the iPad product shot — they replace the CSS world.
 */
export function GameWorldScrollVideos({ progress, screenOn, scrub, compare }: Props) {
  const scrubRef = useRef<HTMLVideoElement>(null);
  const midRef = useRef<HTMLVideoElement>(null);
  const compareRef = useRef<HTMLVideoElement>(null);

  const clips = resolveClips(progress, scrub, compare);
  const on = clamp01(screenOn);
  const scrubClip = clips[0];
  const midClip = clips[1];
  const compareClip = clips[2];

  useLayoutEffect(() => {
    syncVideo(scrubRef.current, scrubClip.playhead, scrubClip.opacity > 0.02);
    syncVideo(midRef.current, midClip.playhead, midClip.opacity > 0.02);
    syncVideo(compareRef.current, compareClip.playhead, compareClip.opacity > 0.02);
  }, [
    scrubClip.playhead,
    scrubClip.opacity,
    midClip.playhead,
    midClip.opacity,
    compareClip.playhead,
    compareClip.opacity,
  ]);

  useLayoutEffect(() => {
    for (const el of [scrubRef.current, midRef.current, compareRef.current]) {
      if (!el) continue;
      el.pause();
      el.muted = true;
    }
  }, []);

  const activePoster =
    compareClip.opacity > 0.45
      ? GAME_WORLD_MEDIA.posters.compare
      : midClip.opacity > 0.35
        ? GAME_WORLD_MEDIA.posters.scrub
        : scrubClip.playhead > 0.7
          ? GAME_WORLD_MEDIA.posters.v80
          : GAME_WORLD_MEDIA.posters.v40;

  return (
    <div
      className="esi-neo-gw-video"
      style={{ "--neo-screen": on } as CSSProperties}
      aria-hidden
    >
      {/* Always-on poster so the stage is never black while videos seek. */}
      <img
        className="esi-neo-gw-video__poster"
        src={activePoster}
        alt=""
        style={{ opacity: on }}
        draggable={false}
      />
      <video
        ref={scrubRef}
        className="esi-neo-gw-video__clip esi-neo-gw-video__clip--scrub"
        src={scrubClip.src}
        poster={scrubClip.poster}
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        style={{ opacity: scrubClip.opacity * on }}
      />
      <video
        ref={midRef}
        className="esi-neo-gw-video__clip esi-neo-gw-video__clip--mid"
        src={midClip.src}
        poster={midClip.poster}
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        style={{ opacity: midClip.opacity * on }}
      />
      <video
        ref={compareRef}
        className="esi-neo-gw-video__clip esi-neo-gw-video__clip--compare"
        src={compareClip.src}
        poster={compareClip.poster}
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        style={{ opacity: compareClip.opacity * on }}
      />
    </div>
  );
}
