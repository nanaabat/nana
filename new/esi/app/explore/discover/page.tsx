import { Ii1ChronicleReels } from "@/components/feed/Ii1ChronicleReels";
import { getCurrentUser } from "@/lib/auth/session";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import { exploreItemsToChronicleReels } from "@/lib/morpho/chronicle-reels";

export const dynamic = "force-dynamic";

/**
 * Chronicle Reels: full-viewport projects with vault Chronicle + Fork (CAD).
 * Nav icon is the list+dot glyph (formerly Discover masonry).
 */
export default async function ExploreChronicleReelsPage() {
  const [user, feedItems] = await Promise.all([
    getCurrentUser(),
    listExploreFeedItems(64),
  ]);
  const items = exploreItemsToChronicleReels(feedItems, 48);

  return <Ii1ChronicleReels items={items} viewerSignedIn={Boolean(user)} />;
}
