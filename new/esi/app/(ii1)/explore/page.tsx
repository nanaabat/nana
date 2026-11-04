import type { Metadata } from "next";
import { ExploreTimeMachineFeed } from "@/components/explore/ExploreTimeMachineFeed";
import { getCurrentUser } from "@/lib/auth/session";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import { listLikedIds, listSavedIds } from "@/lib/db/ii1-engagement";
import { listRepostedIds } from "@/lib/db/ii1-reposts";
import { getProfileByUserId, profileNeedsOnboarding } from "@/lib/db/profiles";
import { redirect } from "next/navigation";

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
  const user = await getCurrentUser();
  // Guests stay on the public feed. Following is a signed-in filter, not a welcome redirect.
  const scope = sp.scope === "following" && user ? "following" : "all";
  // profileNeedsOnboarding soft-fails on DB blips (never throws into error.tsx).
  if (user?.id && (await profileNeedsOnboarding(user.id))) {
    redirect("/welcome?next=/explore");
  }
  const feedItems = await listExploreFeedItems(48, {
    viewerUserId: user?.id ?? null,
    scope,
  }).catch(() => []);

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
