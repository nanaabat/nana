import { redirect } from "next/navigation";
import { ExploreTimeMachineFeed } from "@/components/explore/ExploreTimeMachineFeed";
import { PortfolioIi1Frame } from "@/components/portfolio/PortfolioIi1Frame";
import { getCurrentUser } from "@/lib/auth/session";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import { getProfileByUserId } from "@/lib/db/profiles";

export const dynamic = "force-dynamic";

/** Portfolio Feed = same public moments feed as /explore. */
export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");

  const [feedItems, profile] = await Promise.all([
    listExploreFeedItems(48, { viewerUserId: user.id }),
    getProfileByUserId(user.id).catch(() => null),
  ]);

  return (
    <PortfolioIi1Frame>
      <ExploreTimeMachineFeed
        items={feedItems}
        viewerHandle={profile?.handle ?? null}
        viewerSignedIn
      />
    </PortfolioIi1Frame>
  );
}
