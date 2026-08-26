"use client";

import {
  primaryProcessFace,
  type Ii1Post,
} from "@/lib/morpho/post-formats";
import { resolveMomentMediaRef } from "@/lib/media/moment-media-ref";

type Props = {
  posts: Ii1Post[];
  onOpen: (postId: string) => void;
  empty?: React.ReactNode;
};

export function Ii1PostGrid({ posts, onOpen, empty }: Props) {
  if (posts.length === 0) {
    return <>{empty ?? null}</>;
  }

  return (
    <div className="ii1-post-grid" role="list" aria-label="Posts">
      {posts.map((post) => {
        const face = primaryProcessFace(post.process);
        const rawThumb = post.main.url || face?.url || post.process[0]?.face.url || "";
        const thumb = resolveMomentMediaRef(rawThumb) ?? rawThumb;
        const isVideo =
          post.mediaKind === "video" ||
          face?.mediaKind === "video" ||
          post.main.mediaKind === "video";
        return (
          <button
            key={post.id}
            type="button"
            role="listitem"
            className="ii1-post-grid__cell"
            onClick={() => onOpen(post.id)}
            aria-label={post.caption ? `Open post: ${post.caption.slice(0, 80)}` : "Open post"}
          >
            {thumb && !isVideo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={thumb}
                alt=""
                className="ii1-post-grid__media"
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
              />
            ) : isVideo ? (
              <span className="ii1-post-grid__media ii1-post-grid__media--video" aria-hidden>
                <span className="ii1-post-grid__play" />
              </span>
            ) : (
              <span className="ii1-post-grid__placeholder">{post.caption.slice(0, 40) || "Post"}</span>
            )}
            {post.repostOf ? <span className="ii1-post-grid__badge">Repost</span> : null}
          </button>
        );
      })}
    </div>
  );
}
