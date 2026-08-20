import { Ii1SearchMasonry } from "@/components/feed/Ii1SearchMasonry";
import { PortfolioIi1Frame } from "@/components/portfolio/PortfolioIi1Frame";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import type { Ii1Aspect } from "@/lib/morpho/post-formats";

export const dynamic = "force-dynamic";

function aspectFor(item: { mediaKind?: string }): Ii1Aspect {
  if (item.mediaKind === "video") return "portrait";
  return "portrait";
}

function toPins(
  feedItems: Awaited<ReturnType<typeof listExploreFeedItems>>,
): Ii1Pin[] {
  return feedItems
    .filter((item) => Boolean(item.mediaUrl))
    .map((item) => ({
      id: item.id,
      title: (item.projectTitle || item.caption || "Process").slice(0, 96),
      caption: item.caption || undefined,
      handle: item.author.handle,
      displayName: item.author.displayName,
      avatarUrl: item.author.avatarUrl,
      src: item.mediaUrl as string,
      aspect: aspectFor(item),
      mediaKind: item.mediaKind === "video" ? "video" : "image",
      createdAt: item.createdAt,
      projectId: item.projectId,
    }));
}

/** Portfolio / Chronicle-oriented search: timeline process rows (not Explore masonry). */
export default async function PortfolioSearchPage() {
  const feedItems = await listExploreFeedItems(64);

  return (
    <PortfolioIi1Frame>
      <Ii1SearchMasonry
        pins={toPins(feedItems)}
        posts={momentsToIi1Posts(feedItems)}
        layout="chronicle"
      />
    </PortfolioIi1Frame>
  );
}
