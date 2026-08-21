import { Ii1ChronicleReels } from "@/components/feed/Ii1ChronicleReels";
import { PortfolioIi1Frame } from "@/components/portfolio/PortfolioIi1Frame";
import { getCurrentUser } from "@/lib/auth/session";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import { listLikedIds, listSavedIds } from "@/lib/db/ii1-engagement";
import { listRepostedIds } from "@/lib/db/ii1-reposts";
import { getProfileByUserId } from "@/lib/db/profiles";
import { exploreItemsToChronicleMoments } from "@/lib/morpho/chronicle-reels";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";

export const dynamic = "force-dynamic";

/** Portfolio twin of /explore/discover Chronicle Reels. */
export default async function PortfolioChronicleReelsPage() {
  const user = await getCurrentUser();
  const feedItems = await listExploreFeedItems(64, {
    viewerUserId: user?.id ?? null,
  });
  const moments = exploreItemsToChronicleMoments(feedItems, 48);
  const posts = momentsToIi1Posts(moments);

  let initialLikedIds: string[] = [];
  let initialSavedIds: string[] = [];
  let initialRepostedIds: string[] = [];
  let viewerHandle: string | null = null;
  if (user?.id) {
    const [liked, saved, reposted, profile] = await Promise.all([
      listLikedIds(user.id).catch(() => [] as string[]),
      listSavedIds(user.id).catch(() => [] as string[]),
      listRepostedIds(user.id).catch(() => [] as string[]),
      getProfileByUserId(user.id).catch(() => null),
    ]);
    initialLikedIds = liked;
    initialSavedIds = saved;
    initialRepostedIds = reposted;
    viewerHandle = profile?.handle ?? null;
  }

  return (
    <PortfolioIi1Frame>
      <Ii1ChronicleReels
        posts={posts}
        viewerHandle={viewerHandle}
        viewerSignedIn={Boolean(user)}
        initialLikedIds={initialLikedIds}
        initialSavedIds={initialSavedIds}
        initialRepostedIds={initialRepostedIds}
      />
    </PortfolioIi1Frame>
  );
}
