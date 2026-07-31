"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  src: string;
  className?: string;
  /** When false, stay paused (e.g. off-slide in carousel). */
  active?: boolean;
};

/**
 * Viewport-aware feed video: plays with sound when mostly in view.
 * User can mute; browsers that block autoplay-with-sound fall back to muted play.
 */
export function Ii1FeedVideo({ src, className, active = true }: Props) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(false);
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

  return (
    <div className="ii1-feed-video">
      <video
        ref={ref}
        src={src}
        className={className}
        playsInline
        loop
        controls
        muted={muted}
        onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
      />
      <button
        type="button"
        className="ii1-feed-video__mute"
        aria-label={muted ? "Unmute" : "Mute"}
        onClick={() => {
          const el = ref.current;
          const next = !muted;
          setMuted(next);
          if (el) el.muted = next;
        }}
      >
        {muted ? "Unmute" : "Mute"}
      </button>
    </div>
  );
}
