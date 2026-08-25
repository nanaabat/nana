"use client";

import Link from "next/link";
import { useState } from "react";
import type { DmPostShare } from "@/lib/social/dm-post-link";

type Props = {
  share: DmPostShare;
  className?: string;
};

/** Fixed-size card so OG stills loading never push the thread layout. */
export function Ii1DmPostPreview({ share, className = "" }: Props) {
  const [imgFailed, setImgFailed] = useState(false);
  const href = `/m/${encodeURIComponent(share.postId)}`;
  const ogSrc = `/m/${encodeURIComponent(share.postId)}/opengraph-image`;

  return (
    <Link
      href={href}
      className={`ii1-msgs__post-card${className ? ` ${className}` : ""}`}
      prefetch={false}
      scroll
    >
      <span className="ii1-msgs__post-card-media" aria-hidden>
        {!imgFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={ogSrc}
            alt=""
            width={400}
            height={500}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <span className="ii1-msgs__post-card-fallback">II.I</span>
        )}
      </span>
      <span className="ii1-msgs__post-card-body">
        {share.caption ? (
          <span className="ii1-msgs__post-card-caption">{share.caption}</span>
        ) : null}
        <span className="ii1-msgs__post-card-cta">Open process</span>
      </span>
    </Link>
  );
}
