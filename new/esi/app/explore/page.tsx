import { ExploreTimeMachineFeed } from "@/components/explore/ExploreTimeMachineFeed";
import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import { listExploreFeedItems } from "@/lib/db/explore-feed";

export const dynamic = "force-dynamic";

export default async function ExplorePage() {
  const feedItems = await listExploreFeedItems(64);

  return (
    <Ii1DesktopShell active="home">
      <ExploreTimeMachineFeed items={feedItems} />
    </Ii1DesktopShell>
  );
}
