"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  src: string;
  poster: string;
  label: string;
  className?: string;
};

/** Muted, looping Doud footage. The file loads when the clip is near the screen. */
export function DoudClip({ src, poster, label, className = "" }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setReady(true);
      },
      { rootMargin: "240px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      className={`esi-doud-clip ${className}`.trim()}
      poster={poster}
      src={ready ? src : undefined}
      muted
      autoPlay
      loop
      playsInline
      preload="none"
      aria-label={label}
    />
  );
}
