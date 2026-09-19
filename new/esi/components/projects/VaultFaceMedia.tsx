"use client";

import { useEffect, useRef, useState } from "react";
import { resolveMomentMediaRef } from "@/lib/media/moment-media-ref";

/** Shared still/video vault face for pins, profile, and phone masonry. */
export function VaultFaceMedia(props: {
  src: string;
  kind?: "image" | "video" | null;
  className?: string;
  videoClassName?: string;
  /** Optional letter when src is empty / broken (square fillet tiles). */
  placeholder?: string;
  /** Main feed faces play when on screen. Side thumbs stay still. */
  playInView?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = (resolveMomentMediaRef(props.src) ?? props.src ?? "").trim();
  const isVideo =
    props.kind === "video" ||
    (props.kind !== "image" && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(src));
  const playInView = props.playInView !== false;

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !isVideo) return;
    el.setAttribute("playsinline", "true");
    el.setAttribute("webkit-playsinline", "true");

    const showFrame = () => {
      if (el.currentTime < 0.04) el.currentTime = 0.04;
    };
    el.addEventListener("loadeddata", showFrame);

    if (!playInView) {
      el.pause();
      return () => el.removeEventListener("loadeddata", showFrame);
    }

    const root =
      el.closest(".esi-workspace__content") ||
      el.closest("[data-scroll]") ||
      null;
    const io = new IntersectionObserver(
      ([entry]) => {
        const on = Boolean(entry?.isIntersecting && (entry.intersectionRatio ?? 0) >= 0.35);
        if (!on) {
          el.pause();
          return;
        }
        el.muted = true;
        const play = el.play();
        if (play && typeof play.catch === "function") {
          play.catch(() => {
            el.muted = true;
            void el.play().catch(() => undefined);
          });
        }
      },
      { root: root instanceof Element ? root : null, threshold: [0, 0.35, 0.7] },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      el.removeEventListener("loadeddata", showFrame);
    };
  }, [isVideo, playInView, src]);

  if (!src || failedSrc === src) {
    if (props.placeholder) {
      return (
        <span className={`${props.className || ""} esi-vault-face-media__empty`.trim()} aria-hidden>
          {props.placeholder.slice(0, 1).toUpperCase()}
        </span>
      );
    }
    return <span className={`${props.className || ""} esi-vault-face-media__empty`.trim()} aria-hidden />;
  }

  if (isVideo) {
    return (
      <video
        ref={videoRef}
        className={props.videoClassName || props.className}
        src={src}
        muted
        loop
        playsInline
        preload={playInView ? "auto" : "metadata"}
        disablePictureInPicture
        controlsList="nodownload noplaybackrate noremoteplayback"
        aria-hidden
        onError={() => setFailedSrc(src)}
      />
    );
  }

  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src={src}
      alt=""
      className={props.className}
      onError={() => setFailedSrc(src)}
    />
  );
}
