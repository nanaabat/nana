import { Ii1ExploreSearch } from "@/components/explore/Ii1ExploreSearch";
import { getCurrentUser } from "@/lib/auth/session";
import { listLikedIds, listSavedIds } from "@/lib/db/ii1-engagement";
import { listRepostedIds } from "@/lib/db/ii1-reposts";

export const dynamic = "force-dynamic";

/** Explore search: shell stays server-rendered; grid loads client-side via /api/explore/feed. */
export default async function ExploreSearchPage() {
  const user = await getCurrentUser();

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
    <Ii1ExploreSearch
      viewerSignedIn={Boolean(user)}
      initialLikedIds={initialLikedIds}
      initialSavedIds={initialSavedIds}
      initialRepostedIds={initialRepostedIds}
    />
  );
}
