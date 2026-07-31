"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  src: string;
  className?: string;
  /** When false, stay paused (e.g. off-slide in carousel). */
  active?: boolean;
};

/**
 * Viewport-aware feed video: autoplays when in view, no scrubber or native chrome.
 * Tap toggles mute (starts muted so browsers allow autoplay).
 */
export function Ii1FeedVideo({ src, className, active = true }: Props) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(true);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(Boolean(entry?.isIntersecting && (entry.intersectionRatio ?? 0) >= 0.55));
      },
      { threshold: [0, 0.55, 0.85] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [src]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const shouldPlay = active && inView;
    if (!shouldPlay) {
      el.pause();
      return;
    }
    el.muted = muted;
    const play = el.play();
    if (play && typeof play.catch === "function") {
      play.catch(() => {
        el.muted = true;
        setMuted(true);
        void el.play().catch(() => undefined);
      });
    }
  }, [active, inView, muted, src]);

  function toggleMute() {
    const el = ref.current;
    const next = !muted;
    setMuted(next);
    if (el) {
      el.muted = next;
      if (!next && el.paused && active && inView) {
        void el.play().catch(() => undefined);
      }
    }
  }

  return (
    <button
      type="button"
      className="ii1-feed-video"
      aria-label={muted ? "Unmute video" : "Mute video"}
      onClick={toggleMute}
    >
      <video
        ref={ref}
        src={src}
        className={className}
        playsInline
        loop
        muted={muted}
        preload="metadata"
        disablePictureInPicture
        controlsList="nodownload noplaybackrate noremoteplayback"
      />
      <span className="ii1-feed-video__mute" aria-hidden>
        {muted ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path
              d="M11 5 6 9H3v6h3l5 4V5Z"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            <path d="m16 9 5 5M21 9l-5 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path
              d="M11 5 6 9H3v6h3l5 4V5Z"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            <path
              d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a9 9 0 0 1 0 12"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
        )}
      </span>
    </button>
  );
}
