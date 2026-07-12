import type { Metadata } from "next";
import { ExploreTimeMachineFeed } from "@/components/explore/ExploreTimeMachineFeed";
import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import { listExploreFeedItems } from "@/lib/db/explore-feed";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function ExplorePage() {
  const feedItems = await listExploreFeedItems(48);

  return (
    <Ii1DesktopShell active="home">
      <ExploreTimeMachineFeed items={feedItems} />
    </Ii1DesktopShell>
  );
}
