"use client";

import { useEffect, useRef, useState } from "react";
import { resolveMomentMediaRef } from "@/lib/media/moment-media-ref";
import { withPlayableVideoHint } from "@/lib/media/playable-video-src";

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
  const [playSrc, setPlaySrc] = useState<string | null>(null);
  const src = (resolveMomentMediaRef(props.src) ?? props.src ?? "").trim();
  const isVideo =
    props.kind === "video" ||
    (props.kind !== "image" && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(src));
  const playInView = props.playInView !== false;

  useEffect(() => {
    if (!isVideo || !src) {
      setPlaySrc(null);
      return;
    }
    let cancelled = false;
    const hint = withPlayableVideoHint(src);
    if (!hint) {
      setPlaySrc(src);
      return;
    }
    setPlaySrc(null);
    void fetch(hint, { credentials: "include", cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return src;
        const data = (await res.json().catch(() => null)) as { playUrl?: string } | null;
        return typeof data?.playUrl === "string" && data.playUrl.trim() ? data.playUrl.trim() : src;
      })
      .then((next) => {
        if (!cancelled) setPlaySrc(next);
      })
      .catch(() => {
        if (!cancelled) setPlaySrc(src);
      });
    return () => {
      cancelled = true;
    };
  }, [isVideo, src]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !isVideo || !playSrc) return;
    el.setAttribute("playsinline", "true");
    el.setAttribute("webkit-playsinline", "true");
    el.muted = true;

    if (!playInView) {
      return;
    }

    const tryPlay = () => {
      el.muted = true;
      const play = el.play();
      if (play && typeof play.catch === "function") {
        play.catch(() => {
          el.muted = true;
          void el.play().catch(() => undefined);
        });
      }
    };

    const candidates = [
      el.closest(".esi-workspace__content"),
      el.closest("[data-scroll]"),
      el.closest(".ii1-app__body"),
    ];
    let root: Element | null = null;
    for (const node of candidates) {
      if (!(node instanceof HTMLElement)) continue;
      const overflowY = window.getComputedStyle(node).overflowY;
      if (overflowY === "auto" || overflowY === "scroll") {
        root = node;
        break;
      }
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) tryPlay();
        else el.pause();
      },
      { root, threshold: [0, 0.05, 0.25] },
    );
    io.observe(el);
    tryPlay();
    return () => io.disconnect();
  }, [isVideo, playInView, playSrc]);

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
    if (!playSrc) {
      return (
        <span
          className={`${props.videoClassName || props.className || ""} esi-vault-face-media__empty`.trim()}
          aria-hidden
        />
      );
    }
    return (
      <video
        ref={videoRef}
        className={props.videoClassName || props.className}
        src={playSrc}
        muted
        loop
        autoPlay
        playsInline
        preload="auto"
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
