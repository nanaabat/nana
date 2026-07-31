"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Ii1PostCard } from "@/components/feed/Ii1PostCard";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import type { Ii1Post } from "@/lib/morpho/post-formats";

type Props = {
  open: boolean;
  seedPost: Ii1Post | null;
  onClose: () => void;
  engagementProps?: (postId: string) => {
    liked?: boolean;
    saved?: boolean;
    reposted?: boolean;
    onLike?: (on: boolean) => void;
    onSave?: (on: boolean) => void;
    onRepost?: (on: boolean) => void;
  };
};

function feedItemToMoment(item: ExploreFeedItem) {
  return {
    id: item.id,
    kind: item.kind,
    visibility: item.visibility,
    caption: item.caption,
    createdAt: item.createdAt,
    mediaUrl: item.mediaUrl,
    mediaKind: item.mediaKind,
    projectId: item.projectId,
    processStamps: item.processStamps,
    likes: item.likes,
    saves: item.saves,
    reposts: item.reposts,
    forks: item.forks,
    comments: item.comments,
    author: item.author,
  };
}

export function Ii1ProcessViewer({ open, seedPost, onClose, engagementProps }: Props) {
  const [similar, setSimilar] = useState<Ii1Post[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !seedPost) {
      setSimilar([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const res = await fetch(`/api/explore/similar?id=${encodeURIComponent(seedPost.id)}`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { similar?: ExploreFeedItem[] };
        const items = Array.isArray(data.similar) ? data.similar : [];
        const withAuthors = momentsToIi1Posts(items.map(feedItemToMoment));
        if (!cancelled) setSimilar(withAuthors);
      } catch {
        if (!cancelled) setSimilar([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, seedPost]);

  const stack = useMemo(() => {
    if (!seedPost) return [];
    const rest = similar.filter((p) => p.id !== seedPost.id);
    return [seedPost, ...rest];
  }, [seedPost, similar]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open || !seedPost) return null;

  return (
    <div className="ii1-process-viewer" role="dialog" aria-modal="true" aria-label="Process viewer">
      <header className="ii1-process-viewer__top">
        <button type="button" className="ii1-process-viewer__back" onClick={onClose} aria-label="Close">
          ←
        </button>
        <p className="ii1-process-viewer__title">Process</p>
        <span className="ii1-process-viewer__spacer" />
      </header>

      <div className="ii1-process-viewer__scroller">
        {stack.map((post, index) => {
          const eng = engagementProps?.(post.id);
          return (
            <section key={`${post.id}-${index}`} className="ii1-process-viewer__slide">
              <div className="ii1-process-viewer__media">
                <Ii1PostCard post={post} {...eng} />
              </div>
              <aside className="ii1-process-viewer__rail" aria-label="Actions">
                <Link
                  href={post.author?.handle ? `/u/${post.author.handle}` : "#"}
                  className="ii1-process-viewer__avatar"
                  aria-label={post.author?.handle ? `@${post.author.handle}` : "Author"}
                >
                  {post.author?.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={post.author.avatarUrl} alt="" />
                  ) : (
                    <span>{(post.author?.handle || "?").slice(0, 1).toUpperCase()}</span>
                  )}
                </Link>
                <button
                  type="button"
                  className="ii1-process-viewer__action"
                  onClick={() => eng?.onLike?.(!(eng.liked ?? false))}
                >
                  ♥
                  <small>{post.likes ?? 0}</small>
                </button>
                <span className="ii1-process-viewer__action">
                  💬
                  <small>{post.comments ?? 0}</small>
                </span>
                <button
                  type="button"
                  className="ii1-process-viewer__action"
                  onClick={() => eng?.onRepost?.(!(eng.reposted ?? false))}
                >
                  ↻
                  <small>{post.reposts ?? 0}</small>
                </button>
                <button
                  type="button"
                  className="ii1-process-viewer__action"
                  onClick={() => eng?.onSave?.(!(eng.saved ?? false))}
                >
                  ⌂
                  <small>Save</small>
                </button>
              </aside>
              {index === 0 && loading ? (
                <p className="ii1-process-viewer__similar-hint">Finding similar process…</p>
              ) : null}
              {index === 0 && !loading && stack.length > 1 ? (
                <p className="ii1-process-viewer__similar-hint">Scroll for similar process</p>
              ) : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}
