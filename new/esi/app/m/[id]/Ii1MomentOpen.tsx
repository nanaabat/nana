"use client";

import { Ii1SharedMomentFeed } from "@/components/feed/Ii1SharedMomentFeed";
import type { Ii1Post } from "@/lib/morpho/post-formats";
import type { ShareViewPresentation } from "@/lib/social/share-modes";

export function Ii1MomentOpen({
  seedId,
  posts,
  viewerSignedIn,
  viewerHandle = null,
  shareView = "post",
}: {
  seedId: string;
  posts: Ii1Post[];
  viewerSignedIn: boolean;
  viewerHandle?: string | null;
  shareView?: ShareViewPresentation;
}) {
  return (
    <Ii1SharedMomentFeed
      seedId={seedId}
      posts={posts}
      viewerSignedIn={viewerSignedIn}
      viewerHandle={viewerHandle}
      shareView={shareView}
    />
  );
}
