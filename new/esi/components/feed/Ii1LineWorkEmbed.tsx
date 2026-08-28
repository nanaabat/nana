"use client";

import Link from "next/link";
import { useState } from "react";
import type { LineWorkRef } from "@/lib/ii1/line-work-ref";
import { workRefPill } from "@/lib/ii1/line-work-ref";

type Props = {
  work: LineWorkRef;
  className?: string;
};

/** Rich work attachment for Line cards: process still, Chronicle, or vault. */
export function Ii1LineWorkEmbed({ work, className = "" }: Props) {
  const [imgFailed, setImgFailed] = useState(false);
  const pill = workRefPill(work.kind);
  const href = work.path.startsWith("/") ? work.path : `/${work.path}`;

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
