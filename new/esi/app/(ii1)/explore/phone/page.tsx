import { headers } from "next/headers";
import { Ii1IphonePreview } from "@/components/feed/Ii1IphonePreview";
import { isDoudServing } from "@/lib/config/doud-domain-env";
import { titleForServingHost } from "@/lib/seo/doud-document-title";
import { getCurrentUser } from "@/lib/auth/session";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import { listLikedIds, listSavedIds } from "@/lib/db/ii1-engagement";
import { listRepostedIds } from "@/lib/db/ii1-reposts";
import { getProfileByUserId } from "@/lib/db/profiles";
import { exploreItemsToPins } from "@/lib/morpho/ii1-pins";
import "@/app/ii1-feed.css";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const host = (await headers()).get("host");
  const doud = isDoudServing(host);
  return {
    title: titleForServingHost(host, "II.I · iPhone · Esi"),
    description: doud ? "Doud on iPhone." : "Phone app design surface for ESI II.I Explore",
  };
}

export default async function ExplorePhonePage() {
  const user = await getCurrentUser();
  const feedItems = await listExploreFeedItems(48, { viewerUserId: user?.id ?? null });
  const searchPins = exploreItemsToPins(feedItems);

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
    <Ii1IphonePreview
      feedItems={feedItems}
      searchPins={searchPins}
      viewerHandle={viewerHandle}
      viewerSignedIn={Boolean(user)}
      initialLikedIds={initialLikedIds}
      initialSavedIds={initialSavedIds}
      initialRepostedIds={initialRepostedIds}
    />
  );
}
