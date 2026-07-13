import type { Metadata } from "next";
import { ExploreTimeMachineFeed } from "@/components/explore/ExploreTimeMachineFeed";
import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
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
    <Ii1DesktopShell active="home">
      <ExploreTimeMachineFeed items={feedItems} />
    </Ii1DesktopShell>
  );
}
