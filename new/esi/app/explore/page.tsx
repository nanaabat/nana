import { ExploreTimeMachineFeed } from "@/components/explore/ExploreTimeMachineFeed";
import { listExploreFeedItems } from "@/lib/db/explore-feed";

export const dynamic = "force-dynamic";

export default async function ExplorePage() {
  const feedItems = await listExploreFeedItems(64);

  return <ExploreTimeMachineFeed items={feedItems} />;
}
