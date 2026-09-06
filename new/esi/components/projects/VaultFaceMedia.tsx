"use client";

/** Shared still/video vault face for pins, profile, and phone masonry. */
export function VaultFaceMedia(props: {
  src: string;
  kind?: "image" | "video" | null;
  className?: string;
  videoClassName?: string;
}) {
  const isVideo =
    props.kind === "video" ||
    (props.kind !== "image" && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(props.src));

  if (isVideo) {
    return (
      <video
        className={props.videoClassName || props.className}
        src={props.src}
        muted
        playsInline
        autoPlay
        loop
        preload="metadata"
        aria-hidden
      />
    );
  }

  // eslint-disable-next-line @next/next/no-img-element
  return <img src={props.src} alt="" className={props.className} />;
}
