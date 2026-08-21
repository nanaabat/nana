import { redirect } from "next/navigation";
import { ExploreTimeMachineFeed } from "@/components/explore/ExploreTimeMachineFeed";
import { PortfolioIi1Frame } from "@/components/portfolio/PortfolioIi1Frame";
import { getCurrentUser } from "@/lib/auth/session";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import { getProfileByUserId } from "@/lib/db/profiles";

export const dynamic = "force-dynamic";

type SearchParams = { scope?: string };

/** Portfolio Feed = same public moments feed as /explore. */
export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: Promise<SearchParams> | SearchParams;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");

  const sp = (await Promise.resolve(searchParams ?? {})) as SearchParams;
  const scope = sp.scope === "following" ? "following" : "all";

  const [feedItems, profile] = await Promise.all([
    listExploreFeedItems(48, { viewerUserId: user.id, scope }),
    getProfileByUserId(user.id).catch(() => null),
  ]);

  return (
    <PortfolioIi1Frame>
      <ExploreTimeMachineFeed
        items={feedItems}
        viewerHandle={profile?.handle ?? null}
        viewerSignedIn
        feedScope={scope}
      />
    </PortfolioIi1Frame>
  );
}
