import { Ii1SearchMasonry } from "@/components/feed/Ii1SearchMasonry";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import { exploreItemsToPins } from "@/lib/morpho/ii1-pins";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";

export const dynamic = "force-dynamic";

/** Compass Explore: image grid of public work (no search chrome). */
export default async function ExploreDiscoverPage() {
  const feedItems = await listExploreFeedItems(64);

  return (
    <Ii1SearchMasonry
      pins={exploreItemsToPins(feedItems)}
      posts={momentsToIi1Posts(feedItems)}
      hideSearch
    />
  );
}
