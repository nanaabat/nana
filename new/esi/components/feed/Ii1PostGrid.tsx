"use client";

import {
  primaryProcessFace,
  showProcessBoard,
  type Ii1Post,
} from "@/lib/morpho/post-formats";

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
        const thumb = face?.url || post.main.url || post.process[0]?.face.url || "";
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
            {thumb ? (
              isVideo ? (
                <video src={thumb} className="ii1-post-grid__media" muted playsInline />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={thumb} alt="" className="ii1-post-grid__media" />
              )
            ) : (
              <span className="ii1-post-grid__placeholder">{post.caption.slice(0, 40) || "Post"}</span>
            )}
            {post.repostOf ? <span className="ii1-post-grid__badge">Repost</span> : null}
            {showProcessBoard(post.process) ? (
              <span className="ii1-post-grid__badge ii1-post-grid__badge--process">Process</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
