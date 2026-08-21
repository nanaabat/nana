import { Ii1ChronicleReels } from "@/components/feed/Ii1ChronicleReels";
import { PortfolioIi1Frame } from "@/components/portfolio/PortfolioIi1Frame";
import { getCurrentUser } from "@/lib/auth/session";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import { exploreItemsToChronicleReels } from "@/lib/morpho/chronicle-reels";

export const dynamic = "force-dynamic";

/** Portfolio twin of /explore/discover Chronicle Reels. */
export default async function PortfolioChronicleReelsPage() {
  const [user, feedItems] = await Promise.all([
    getCurrentUser(),
    listExploreFeedItems(64),
  ]);
  const items = exploreItemsToChronicleReels(feedItems, 48);

  return (
    <PortfolioIi1Frame>
      <Ii1ChronicleReels items={items} viewerSignedIn={Boolean(user)} />
    </PortfolioIi1Frame>
  );
}
