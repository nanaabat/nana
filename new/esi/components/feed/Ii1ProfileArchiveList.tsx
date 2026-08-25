"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Ii1PostGrid } from "@/components/feed/Ii1PostGrid";
import { Ii1PostSheet } from "@/components/feed/Ii1PostSheet";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import type { PortfolioFeedMoment } from "@/lib/portfolio/explore-feed";
import type { ProfileMoment, PublicProfile } from "@/types/profile";

type Props = {
  profile: PublicProfile;
  moments: ProfileMoment[];
};

export function Ii1ProfileArchiveList({ profile, moments: initialMoments }: Props) {
  const router = useRouter();
  const [moments, setMoments] = useState(initialMoments);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const posts = useMemo(() => {
    const asFeed: PortfolioFeedMoment[] = moments.map((m) => ({
      ...m,
      author: {
        handle: profile.handle,
        displayName: profile.displayName,
        avatarUrl: profile.avatarUrl,
      },
      viewerRelation: "none" as const,
    }));
    return momentsToIi1Posts(asFeed, { includeDemoWhenEmpty: false, prependDemo: false });
  }, [moments, profile]);

  const expandedPost = useMemo(
    () => posts.find((p) => p.id === expandedPostId) ?? null,
    [posts, expandedPostId],
  );

  async function unarchive(momentId: string) {
    setBusyId(momentId);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/moments/${encodeURIComponent(momentId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: false }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || data?.error || "Could not restore post");
      }
      setMoments((prev) => prev.filter((m) => m.id !== momentId));
      setStatusMsg("Post restored to your profile");
      router.refresh();
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : "Could not restore post");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="ii1-profile ii1-profile--archive" aria-label="Archive">
      <header className="ii1-profile__archive-head">
        <Link href="/explore/profile" className="ii1-profile__archive-back">
          Back to profile
        </Link>
        <h1 className="ii1-profile__archive-title">Archive</h1>
        <p className="ii1-profile__archive-lede">
          Posts you archived are hidden from your profile until you restore them.
        </p>
      </header>

      {statusMsg ? <p className="ii1-profile__status">{statusMsg}</p> : null}

      {posts.length === 0 ? (
        <p className="ii1-profile__empty">No archived posts.</p>
      ) : (
        <ul className="ii1-profile__archive-list" aria-label="Archived posts">
          {posts.map((post) => (
            <li key={post.id} className="ii1-profile__archive-item">
              <div className="ii1-profile__archive-grid">
                <Ii1PostGrid posts={[post]} onOpen={(id) => setExpandedPostId(id)} />
              </div>
              <div className="ii1-profile__archive-actions">
                <button
                  type="button"
                  className="ii1-profile__btn ii1-profile__btn--primary"
                  disabled={busyId === post.id}
                  onClick={() => void unarchive(post.id)}
                >
                  {busyId === post.id ? "Restoring…" : "Unarchive"}
                </button>
                <button
                  type="button"
                  className="ii1-profile__btn"
                  onClick={() => setExpandedPostId(post.id)}
                >
                  Open
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Ii1PostSheet
        open={Boolean(expandedPost)}
        post={expandedPost}
        onClose={() => setExpandedPostId(null)}
        viewerSignedIn
        viewerHandle={profile.handle}
        profileHandle={profile.handle}
        feedContext="profile"
      />
    </section>
  );
}
