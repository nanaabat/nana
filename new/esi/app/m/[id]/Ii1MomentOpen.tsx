"use client";

import { useRouter } from "next/navigation";
import { Ii1ProcessViewer } from "@/components/feed/Ii1ProcessViewer";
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
    <Ii1ProcessViewer
      open
      seedPost={post}
      viewerSignedIn={viewerSignedIn}
      viewerHandle={viewerHandle}
      loadSimilar={false}
      onClose={() => {
        if (post.id.startsWith("ii1-demo-")) {
          router.push("/explore");
          return;
        }
        router.push(handle ? `/u/${encodeURIComponent(handle)}` : "/explore");
      }}
    />
  );
}
