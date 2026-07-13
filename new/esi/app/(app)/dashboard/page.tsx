import { redirect } from "next/navigation";
import { ExploreTimeMachineFeed } from "@/components/explore/ExploreTimeMachineFeed";
import { PortfolioIi1Frame } from "@/components/portfolio/PortfolioIi1Frame";
import { getCurrentUser } from "@/lib/auth/session";
import { listExploreFeedItems } from "@/lib/db/explore-feed";

export const dynamic = "force-dynamic";

/** Portfolio Feed = same public moments feed as /explore. */
export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");

  const feedItems = await listExploreFeedItems(48, { viewerUserId: user.id });

  return (
    <PortfolioIi1Frame>
      <ExploreTimeMachineFeed items={feedItems} />
    </PortfolioIi1Frame>
  );
}
