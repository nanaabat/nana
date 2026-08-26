"use client";

import { useRouter } from "next/navigation";
import { Ii1PostSheet } from "@/components/feed/Ii1PostSheet";
import type { Ii1Post } from "@/lib/morpho/post-formats";

export function Ii1MomentOpen({
  post,
  viewerSignedIn,
  viewerHandle = null,
}: {
  post: Ii1Post;
  viewerSignedIn: boolean;
  viewerHandle?: string | null;
}) {
  const router = useRouter();
  const handle = post.author?.handle;

  return (
    <Ii1PostSheet
      open
      post={post}
      feedContext="explore"
      viewerSignedIn={viewerSignedIn}
      viewerHandle={viewerHandle}
      initialPlaying
      onClose={() => {
        if (typeof window !== "undefined" && window.history.length > 1) {
          router.back();
          return;
        }
        if (post.id.startsWith("ii1-demo-")) {
          router.push("/explore");
          return;
        }
        router.push(handle ? `/u/${encodeURIComponent(handle)}` : "/explore");
      }}
    />
  );
}
