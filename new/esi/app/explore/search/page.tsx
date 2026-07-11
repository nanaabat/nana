import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import { Ii1SearchMasonry } from "@/components/feed/Ii1SearchMasonry";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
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
      src: item.mediaUrl as string,
      aspect: aspectFor(item),
      createdAt: item.createdAt,
      projectId: item.projectId,
    }));
}

export default async function ExploreSearchPage() {
  const feedItems = await listExploreFeedItems(64);

  return (
    <Ii1DesktopShell active="search">
      <Ii1SearchMasonry pins={toPins(feedItems)} />
    </Ii1DesktopShell>
  );
}
