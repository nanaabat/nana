"use client";

import { primaryProcessFace, type Ii1Post } from "@/lib/morpho/post-formats";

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
        const views = Math.max(0, Math.floor(Number(post.views ?? 0)));
        return (
          <button
            key={post.id}
            type="button"
            role="listitem"
            className="ii1-post-grid__cell"
            onClick={() => onOpen(post.id)}
            aria-label={
              post.vaultCard
                ? post.projectTitle
                  ? `Open vault: ${post.projectTitle}`
                  : "Open vault"
                : post.caption
                  ? `Open post: ${post.caption.slice(0, 80)}`
                  : "Open post"
            }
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
                </span>
              ) : (
                <span className="ii1-post-grid__media ii1-post-grid__media--video" aria-hidden />
              )
            ) : (
              <span className="ii1-post-grid__placeholder">{post.caption.slice(0, 40) || "Post"}</span>
            )}
            {post.repostOf ? <span className="ii1-post-grid__badge">Repost</span> : null}
            {post.vaultCard ? <span className="ii1-post-grid__badge">Vault</span> : null}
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
