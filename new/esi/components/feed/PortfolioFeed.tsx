"use client";

import { Ii1PostCard } from "@/components/feed/Ii1PostCard";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import {
  applyRelationLensToPost,
} from "@/lib/social/relationship-feed";
import type { PortfolioFeedMoment } from "@/lib/portfolio/explore-feed";
import type { ViewerAuthorRelation } from "@/lib/social/relationship-types";

type PortfolioFeedProps = {
  moments: PortfolioFeedMoment[];
  emptyTitle: string;
  emptyBody: string;
  onDelete?: (id: string) => void;
  vaultLinkOverride?: string;
  profileHandle?: string;
  profileDisplayName?: string;
  profileAvatarUrl?: string;
  isOwner?: boolean;
  onMediaPositionChange?: (momentId: string, position: string) => void;
  layout?: "instagram" | "masonry";
  feedContext?: "explore" | "profile";
  prependDemo?: boolean;
};

export function PortfolioFeed({
  moments,
  emptyTitle,
  emptyBody,
  onDelete,
  profileHandle,
  profileDisplayName,
  profileAvatarUrl,
  feedContext = "profile",
  prependDemo = false,
}: PortfolioFeedProps) {
  const withAuthor = moments.map((m) => {
    if (m.author || !profileHandle) return m;
    return {
      ...m,
      author: {
        handle: profileHandle,
        displayName: profileDisplayName ?? profileHandle,
        avatarUrl: profileAvatarUrl,
      },
    };
  });

  const posts = momentsToIi1Posts(withAuthor, {
    prependDemo: prependDemo,
    includeDemoWhenEmpty: false,
  }).map((post) => {
    const source = withAuthor.find((m) => m.id === post.id);
    const relation = (source?.viewerRelation ?? post.viewerRelation ?? "none") as ViewerAuthorRelation;
    const shaped = applyRelationLensToPost(
      { ...post, viewerRelation: relation, feedLens: source?.feedLens ?? post.feedLens ?? null },
      relation,
    );
    return shaped;
  });

  if (posts.length === 0) {
    return (
      <div className="esi-feed__empty">
        <p className="esi-feed__empty-title">{emptyTitle}</p>
        <p className="esi-feed__empty-body">{emptyBody}</p>
      </div>
    );
  }

  return (
    <div className={`ii1-feed ii1-feed--${feedContext}`}>
      <div className="ii1-feed__list" role="list">
        {posts.map((post) => (
          <div key={post.id} id={`ii1-post-${post.id}`}>
            <Ii1PostCard
              post={post}
              feedContext={feedContext}
              profileHandle={profileHandle}
              onDelete={onDelete}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
