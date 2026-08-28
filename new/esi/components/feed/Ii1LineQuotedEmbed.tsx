"use client";

import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import { formatLineFeedTime } from "@/lib/ii1/shipped-lines";
import { parseLineWorkRef } from "@/lib/ii1/line-work-ref";
import { parseDmPostShare } from "@/lib/social/dm-post-link";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

type Props = {
  line: Ii1ShippedLine;
};

/** Compact quoted Line inside a quote repost card. */
export function Ii1LineQuotedEmbed({ line }: Props) {
  const name = line.authorDisplayName || line.authorHandle || "Someone";
  const src = sanitizeAvatarUrl(line.authorAvatarUrl);
  const work = parseLineWorkRef(line.body);
  const share = parseDmPostShare(line.body);
  const text = work?.caption || share?.caption || line.body;

  return (
    <a
      href={`/explore/line/l/${encodeURIComponent(line.id)}`}
      className="ii1-line-quote"
      onClick={(e) => e.stopPropagation()}
    >
      <header className="ii1-line-quote__head">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" className="ii1-line-quote__avatar" />
        ) : null}
        <strong>{name}</strong>
        <time dateTime={line.createdAt}>{formatLineFeedTime(line.createdAt)}</time>
      </header>
      {text ? <p className="ii1-line-quote__body">{text}</p> : null}
      <span className="ii1-line-quote__brand">Line on II.I</span>
    </a>
  );
}
