import type { Metadata } from "next";
import { headers } from "next/headers";
import { ExploreTimeMachineFeed } from "@/components/explore/ExploreTimeMachineFeed";
import { getCurrentUser } from "@/lib/auth/session";
import { isDoudServing } from "@/lib/config/doud-domain-env";
import { readDoudWaitlistStatus } from "@/lib/doud-waitlist/membership";
import { doudExploreOnboardingRedirect } from "@/lib/doud-waitlist/rules";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import { listLikedIds, listSavedIds } from "@/lib/db/ii1-engagement";
import { listRepostedIds } from "@/lib/db/ii1-reposts";
import { getProfileByUserId, profileNeedsOnboarding } from "@/lib/db/profiles";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host");
  const doud = isDoudServing(host);
  return {
    title: doud ? "Doud" : "II.I · Esi",
    description: doud
      ? "Doud."
      : "ESI II.I Explore: process feed, search, and profile on phone and desktop.",
    robots: { index: false, follow: false },
  };
}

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
  // On Doud, an approved account still needs an II.I handle. Sending them to
  // /welcome loops, because that page's Continue link is /explore.
  if (user?.id && (await profileNeedsOnboarding(user.id))) {
    const host = (await headers()).get("host");
    const doud = isDoudServing(host);
    const status = doud ? await readDoudWaitlistStatus(user.id) : null;
    const dest = doudExploreOnboardingRedirect({
      doud,
      needsOnboarding: true,
      status,
    });
    if (dest) redirect(dest);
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
