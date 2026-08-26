"use client";

import {
  clampProcessStamps,
  primaryProcessFace,
  showProcessBoard,
  type Ii1Post,
} from "@/lib/morpho/post-formats";

type Props = {
  posts: Ii1Post[];
  onOpen: (postId: string) => void;
  empty?: React.ReactNode;
  /** Owner-only view counts on grid cells. */
  showOwnerViews?: boolean;
};

function formatViewCount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 10_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  if (n < 1_000_000) return `${Math.round(n / 1000)}k`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}

export function Ii1PostGrid({ posts, onOpen, empty, showOwnerViews = false }: Props) {
  if (posts.length === 0) {
    return <>{empty ?? null}</>;
  }

  return (
    <div className="ii1-post-grid" role="list" aria-label="Posts">
      {posts.map((post) => {
        const face = primaryProcessFace(post.process);
        const thumb = post.main.url || face?.url || post.process[0]?.face.url || "";
        const isVideo =
          post.mediaKind === "video" ||
          face?.mediaKind === "video" ||
          post.main.mediaKind === "video";
        const stamps = clampProcessStamps(post.process);
        const isProcess = showProcessBoard(stamps) || stamps.length > 1;
        const isCarousel = (post.slides?.length ?? 0) > 1;
        const views = Math.max(0, Math.floor(Number(post.views ?? 0)));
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
              />
            ) : isVideo ? (
              thumb ? (
                <span className="ii1-post-grid__media ii1-post-grid__media--video">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumb} alt="" loading="lazy" decoding="async" />
                  <span className="ii1-post-grid__play" />
                </span>
              ) : (
                <span className="ii1-post-grid__media ii1-post-grid__media--video" aria-hidden>
                  <span className="ii1-post-grid__play" />
                </span>
              )
            ) : (
              <span className="ii1-post-grid__placeholder">{post.caption.slice(0, 40) || "Post"}</span>
            )}
            {isProcess ? (
              <span className="ii1-post-grid__type" title="Process" aria-label="Process">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <rect x="3" y="5" width="18" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M7 5v14M17 5v14" stroke="currentColor" strokeWidth="1.6" />
                  <path
                    d="M10.2 9.6 15 12l-4.8 2.4V9.6Z"
                    fill="currentColor"
                  />
                </svg>
              </span>
            ) : isCarousel ? (
              <span className="ii1-post-grid__type" title="Carousel" aria-label="Carousel">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <rect x="6" y="5" width="13" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
                  <path
                    d="M4 8v10.5A1.5 1.5 0 0 0 5.5 20H16"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            ) : isVideo ? (
              <span className="ii1-post-grid__type" title="Video" aria-label="Video">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <rect x="3" y="6" width="14" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M17 10.5 21 8v8l-4-2.5v-3Z" fill="currentColor" />
                </svg>
              </span>
            ) : null}
            {post.repostOf ? <span className="ii1-post-grid__badge">Repost</span> : null}
            {showOwnerViews && views > 0 ? (
              <span className="ii1-post-grid__views" title="Views (only you see this)">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path
                    d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  />
                  <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.6" />
                </svg>
                {formatViewCount(views)}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
