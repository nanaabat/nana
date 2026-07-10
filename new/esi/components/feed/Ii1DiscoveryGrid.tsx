"use client";

import type { Ii1Post } from "@/lib/morpho/post-formats";

type Props = {
  posts: Ii1Post[];
  onSelect?: (postId: string) => void;
  activePostId?: string | null;
};

/** Pinterest-style visual discovery — scan by image, not phase labels. */
export function Ii1DiscoveryGrid({ posts, onSelect, activePostId }: Props) {
  const thumbs = posts.filter((p) => p.main.url);

  if (thumbs.length === 0) return null;

  return (
    <section className="ii1-discover" aria-label="Browse by image">
      <p className="ii1-discover__label">Look</p>
      <div className="ii1-discover__grid">
        {thumbs.map((post) => {
          const active = post.id === activePostId;
          return (
            <button
              key={post.id}
              type="button"
              className={`ii1-discover__tile${active ? " is-active" : ""}`}
              style={{ aspectRatio: post.aspect === "landscape" ? "16 / 9" : post.aspect === "story" ? "9 / 16" : "4 / 5" }}
              onClick={() => {
                onSelect?.(post.id);
                if (typeof document !== "undefined") {
                  document.getElementById(`ii1-post-${post.id}`)?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  });
                }
              }}
              aria-label={post.caption || post.author?.handle || "Open post"}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={post.main.url} alt="" />
            </button>
          );
        })}
      </div>
    </section>
  );
}
