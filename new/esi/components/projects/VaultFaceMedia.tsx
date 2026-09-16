"use client";

import { useState } from "react";
import { resolveMomentMediaRef } from "@/lib/media/moment-media-ref";

/** Shared still/video vault face for pins, profile, and phone masonry. */
export function VaultFaceMedia(props: {
  src: string;
  kind?: "image" | "video" | null;
  className?: string;
  videoClassName?: string;
  /** Optional letter when src is empty / broken (square fillet tiles). */
  placeholder?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = (resolveMomentMediaRef(props.src) ?? props.src ?? "").trim();
  const isVideo =
    props.kind === "video" ||
    (props.kind !== "image" && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(src));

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
        className={props.videoClassName || props.className}
        src={src}
        muted
        playsInline
        autoPlay
        loop
        preload="metadata"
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

