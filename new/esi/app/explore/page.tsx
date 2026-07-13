import type { Metadata } from "next";
import { ExploreTimeMachineFeed } from "@/components/explore/ExploreTimeMachineFeed";
import { getCurrentUser } from "@/lib/auth/session";
import { listExploreFeedItems } from "@/lib/db/explore-feed";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function ExplorePage() {
  const user = await getCurrentUser();
  const feedItems = await listExploreFeedItems(48, { viewerUserId: user?.id ?? null });

  return (
    <ExploreTimeMachineFeed items={feedItems} />
  );
}

