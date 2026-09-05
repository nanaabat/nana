"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { LineWorkRef } from "@/lib/ii1/line-work-ref";
import { workRefPill } from "@/lib/ii1/line-work-ref";
import { splitLineBodyMedia } from "@/lib/ii1/line-attach-media";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

type Props = {
  work: LineWorkRef;
  className?: string;
};

type ForkPreview = {
  id: string;
  body: string;
  authorHandle?: string | null;
  authorDisplayName?: string | null;
  authorAvatarUrl?: string | null;
};

/** Rich work attachment for Line cards: process still, Chronicle, vault, or forked Line. */
export function Ii1LineWorkEmbed({ work, className = "" }: Props) {
  const [imgFailed, setImgFailed] = useState(false);
  const [forkPreview, setForkPreview] = useState<ForkPreview | null>(null);
  const pill = workRefPill(work.kind);
  const href = work.path.startsWith("/") ? work.path : `/${work.path}`;

  useEffect(() => {
    if (work.kind !== "line_fork" || !work.id) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/ii1/lines?scope=one&id=${encodeURIComponent(work.id)}`, {
          credentials: "include",
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled || !res.ok) return;
        const line = (data as { line?: ForkPreview }).line;
        if (line?.id) setForkPreview(line);
      } catch {
        /* preview optional */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [work.kind, work.id]);

  if (work.kind === "moment_post") {
    const ogSrc = `/m/${encodeURIComponent(work.id)}/opengraph-image`;
    return (
      <Link
        href={`/m/${encodeURIComponent(work.id)}`}
        className={`ii1-line-embed ii1-line-embed--process${className ? ` ${className}` : ""}`}
        prefetch={false}
      >
        <span className="ii1-line-embed__pill">{pill}</span>
        <span className="ii1-line-embed__media" aria-hidden>
          {!imgFailed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={ogSrc}
              alt=""
              width={400}
              height={280}
              loading="lazy"
              decoding="async"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <span className="ii1-line-embed__fallback">II.I</span>
          )}
        </span>
        <span className="ii1-line-embed__foot">
          {work.caption ? (
            <span className="ii1-line-embed__caption">{work.caption}</span>
          ) : null}
          <span className="ii1-line-embed__cta">Open process</span>
        </span>
      </Link>
    );
  }

  if (work.kind === "line_fork") {
    const previewText = forkPreview
      ? splitLineBodyMedia(forkPreview.body).text || work.caption
      : work.caption;
    const name =
      forkPreview?.authorDisplayName ||
      forkPreview?.authorHandle ||
      (work.caption.match(/@([a-zA-Z0-9_]+)/)?.[1] ?? null);
    const avatar = sanitizeAvatarUrl(forkPreview?.authorAvatarUrl);
    const media = forkPreview ? splitLineBodyMedia(forkPreview.body).media : [];

    return (
      <Link
        href={`/explore/line/l/${encodeURIComponent(work.id)}`}
        className={`ii1-line-embed ii1-line-embed--fork${className ? ` ${className}` : ""}`}
        prefetch={false}
      >
        <span className="ii1-line-embed__pill">
          <span className="ii1-line-embed__fork-tag">Fork</span>
          {pill}
        </span>
        <span className="ii1-line-embed__link-body">
          {name ? (
            <span className="ii1-line-embed__fork-author">
              {avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatar} alt="" className="ii1-line-embed__fork-avatar" />
              ) : null}
              <strong>{name}</strong>
            </span>
          ) : null}
          {previewText ? (
            <span className="ii1-line-embed__caption">{previewText}</span>
          ) : (
            <span className="ii1-line-embed__caption">Forked Line</span>
          )}
          {media.length > 0 ? (
            <span className="ii1-line-embed__fork-media" aria-hidden>
              {media.slice(0, 3).map((m, i) =>
                m.kind === "video" ? (
                  <video key={`${m.url}-${i}`} src={m.url} muted playsInline preload="metadata" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={`${m.url}-${i}`} src={m.url} alt="" />
                ),
              )}
            </span>
          ) : null}
          <span className="ii1-line-embed__cta">Open Line</span>
        </span>
      </Link>
    );
  }

  const title =
    work.caption ||
    (work.kind === "chronicle" ? "Open Chronicle" : "Open vault");

  return (
    <Link
      href={href}
      className={`ii1-line-embed ii1-line-embed--link${className ? ` ${className}` : ""}`}
      prefetch={false}
    >
      <span className="ii1-line-embed__pill">{pill}</span>
      <span className="ii1-line-embed__link-body">
        <strong className="ii1-line-embed__title">{title}</strong>
        <span className="ii1-line-embed__cta">
          {work.kind === "chronicle" ? "Land in Chronicle" : "Open vault"}
        </span>
      </span>
    </Link>
  );
}
