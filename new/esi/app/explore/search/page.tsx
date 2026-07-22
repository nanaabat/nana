import { Ii1SearchMasonry } from "@/components/feed/Ii1SearchMasonry";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import { exploreItemsToPins } from "@/lib/morpho/ii1-pins";

export const dynamic = "force-dynamic";

export default async function ExploreSearchPage() {
  const feedItems = await listExploreFeedItems(64);

  return <Ii1SearchMasonry pins={exploreItemsToPins(feedItems)} />;
}
