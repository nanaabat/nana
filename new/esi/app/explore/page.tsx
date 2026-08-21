import type { Metadata } from "next";
import { ExploreTimeMachineFeed } from "@/components/explore/ExploreTimeMachineFeed";
import { getCurrentUser } from "@/lib/auth/session";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import { listLikedIds, listSavedIds } from "@/lib/db/ii1-engagement";
import { listRepostedIds } from "@/lib/db/ii1-reposts";
import { getProfileByUserId } from "@/lib/db/profiles";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "II.I · Esi",
  description: "ESI II.I Explore: process feed, search, and profile on phone and desktop.",
  robots: { index: false, follow: false },
};

type SearchParams = { scope?: string };

export default async function ExplorePage({
  searchParams,
}: {
  searchParams?: Promise<SearchParams> | SearchParams;
}) {
  const sp = (await Promise.resolve(searchParams ?? {})) as SearchParams;
  const scope = sp.scope === "following" ? "following" : "all";
  const user = await getCurrentUser();
  const feedItems = await listExploreFeedItems(48, {
    viewerUserId: user?.id ?? null,
    scope,
  });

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
    <ExploreTimeMachineFeed
      items={feedItems}
      viewerHandle={viewerHandle}
      viewerSignedIn={Boolean(user)}
      feedScope={scope}
      initialLikedIds={initialLikedIds}
      initialSavedIds={initialSavedIds}
      initialRepostedIds={initialRepostedIds}
    />
  );
}
