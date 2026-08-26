import { Ii1SearchMasonry } from "@/components/feed/Ii1SearchMasonry";
import { getCurrentUser } from "@/lib/auth/session";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import { listLikedIds, listSavedIds } from "@/lib/db/ii1-engagement";
import { listRepostedIds } from "@/lib/db/ii1-reposts";
import { exploreItemsToPins } from "@/lib/morpho/ii1-pins";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";

/** Cap explore search at 80 so lock-scroll bands stay fed without dumping the corpus. */
export const dynamic = "force-dynamic";

export default async function ExploreSearchPage() {
  const user = await getCurrentUser();
  const feedItems = await listExploreFeedItems(80);

  let initialLikedIds: string[] = [];
  let initialSavedIds: string[] = [];
  let initialRepostedIds: string[] = [];
  if (user?.id) {
    const [liked, saved, reposted] = await Promise.all([
      listLikedIds(user.id).catch(() => [] as string[]),
      listSavedIds(user.id).catch(() => [] as string[]),
      listRepostedIds(user.id).catch(() => [] as string[]),
    ]);
    initialLikedIds = liked;
    initialSavedIds = saved;
    initialRepostedIds = reposted;
  }

  return (
    <Ii1SearchMasonry
      pins={exploreItemsToPins(feedItems)}
      posts={momentsToIi1Posts(feedItems)}
      viewerSignedIn={Boolean(user)}
      initialLikedIds={initialLikedIds}
      initialSavedIds={initialSavedIds}
      initialRepostedIds={initialRepostedIds}
    />
  );
}
