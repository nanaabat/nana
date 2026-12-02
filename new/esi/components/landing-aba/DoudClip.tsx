"use client";

import { useEffect, useRef, useState } from "react";

type Play = "auto" | "visible" | "tap";

type Props = {
  src: string;
  poster: string;
  label: string;
  className?: string;
  /** auto loops near the screen. visible plays only while in view. tap waits for a press. */
  play?: Play;
};

/** Muted Doud footage. The file stays unloaded until the clip is needed. */
export function DoudClip({ src, poster, label, className = "", play = "auto" }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [armed, setArmed] = useState(play === "tap" ? false : false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || play === "tap") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setArmed(true);
      },
      { rootMargin: play === "visible" ? "0px" : "240px", threshold: play === "visible" ? 0.35 : 0 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [play]);

  useEffect(() => {
    const node = ref.current;
    if (!node || play !== "visible" || !armed) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) node.play().catch(() => {});
        else node.pause();
      },
      { threshold: 0.55 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [play, armed]);

  useEffect(() => {
    if (play === "tap" && playing) ref.current?.play().catch(() => {});
  }, [play, playing]);

  function start() {
    setArmed(true);
    setPlaying(true);
  }

  const showSrc = play === "tap" ? playing : armed;

  return (
    <span className={`esi-doud-still ${className}`.trim()}>
      <video
        ref={ref}
        className="esi-doud-clip"
        poster={poster}
        src={showSrc ? src : undefined}
        muted
        autoPlay={play !== "tap"}
        loop
        playsInline
        preload="none"
        aria-label={label}
      />
      {play === "tap" && !playing ? (
        <button type="button" className="esi-doud-still__play" onClick={start}>
          Play
        </button>
      ) : null}
    </span>
  );
}
