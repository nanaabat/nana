"use client";

import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import { formatLineFeedTime } from "@/lib/ii1/shipped-lines";
import { parseLineWorkRef } from "@/lib/ii1/line-work-ref";
import { pushLineProfile } from "@/lib/ii1/line-profile";
import { splitLineBodyMedia } from "@/lib/ii1/line-attach-media";
import { parseDmPostShare } from "@/lib/social/dm-post-link";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

type Props = {
  line: Ii1ShippedLine;
};

/** Compact quoted / forked Line preview (never shows raw /explore/line paths). */
export function Ii1LineQuotedEmbed({ line }: Props) {
  const name = line.authorDisplayName || line.authorHandle || "Someone";
  const handle = line.authorHandle?.replace(/^@/, "") || "";
  const src = sanitizeAvatarUrl(line.authorAvatarUrl);
  const work = parseLineWorkRef(line.body);
  const share = parseDmPostShare(line.body);
  const { text: mediaCaption, media } = splitLineBodyMedia(line.body);
  const text = work?.caption || share?.caption || mediaCaption;
  const permalink = `/explore/line/l/${encodeURIComponent(line.id)}`;

  return (
    <div className="ii1-line-quote">
      <button
        type="button"
        className="ii1-line-quote__profile"
        disabled={!handle}
        onClick={(e) => {
          e.stopPropagation();
          if (handle) pushLineProfile(handle);
        }}
        aria-label={handle ? `${name}, view Line profile` : name}
      >
        <span className="ii1-line-quote__avatar-wrap" aria-hidden>
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="" className="ii1-line-quote__avatar" />
          ) : (
            <span className="ii1-line-quote__avatar-fallback">
              {name
                .split(/\s+/)
                .map((p) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </span>
          )}
        </span>
        <strong>{name}</strong>
        {handle ? <span className="ii1-line-quote__handle">@{handle}</span> : null}
        <time dateTime={line.createdAt}>{formatLineFeedTime(line.createdAt)}</time>
      </button>
      <a
        href={permalink}
        className="ii1-line-quote__body-link"
        onClick={(e) => e.stopPropagation()}
      >
        {text ? <p className="ii1-line-quote__body">{text}</p> : null}
        {media.length > 0 ? (
          <ul className="ii1-line-quote__media" aria-label="Attached media">
            {media.slice(0, 3).map((item, i) => (
              <li key={`${item.url}-${i}`}>
                {item.kind === "video" ? (
                  <video src={item.url} muted playsInline preload="metadata" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.url} alt="" />
                )}
              </li>
            ))}
          </ul>
        ) : null}
        <span className="ii1-line-quote__brand">Line on II.I</span>
      </a>
    </div>
  );
}
