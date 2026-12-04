"use client";

import { useEffect, useRef, useState } from "react";

type Play = "auto" | "visible" | "tap" | "open" | "near";

type Props = {
  src: string;
  poster: string;
  label: string;
  className?: string;
  /**
   * auto loops once the clip is near the screen.
   * near does the same, then calls play() so a phone starts it.
   * visible plays only while in view.
   * open plays as soon as the element mounts (a sheet that just opened).
   * tap waits for a press.
   */
  play?: Play;
};

function startMuted(node: HTMLVideoElement) {
  node.muted = true;
  node.play().catch(() => {});
}

/** Muted Doud footage. The file stays unloaded until the clip is needed. */
export function DoudClip({ src, poster, label, className = "", play = "auto" }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const immediate = play === "open";
  const [armed, setArmed] = useState(immediate);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (node) node.muted = true;
  }, []);

  useEffect(() => {
    const node = ref.current;
    if (!node || play === "tap" || play === "open") return;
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
        if (entry?.isIntersecting) startMuted(node);
        else node.pause();
      },
      { threshold: 0.55 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [play, armed]);

  useEffect(() => {
    if (play === "tap" && playing) {
      const node = ref.current;
      if (node) startMuted(node);
    }
  }, [play, playing]);

  useEffect(() => {
    const node = ref.current;
    if (!node || !armed || (play !== "open" && play !== "near")) return;
    startMuted(node);
    const onReady = () => startMuted(node);
    node.addEventListener("loadeddata", onReady);
    return () => node.removeEventListener("loadeddata", onReady);
  }, [armed, play]);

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
        preload={immediate ? "auto" : "none"}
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
