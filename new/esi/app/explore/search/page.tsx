import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import { Ii1SearchMasonry } from "@/components/feed/Ii1SearchMasonry";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import { listExploreDesigners } from "@/lib/db/profiles";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import type { Ii1Aspect } from "@/lib/morpho/post-formats";

export const dynamic = "force-dynamic";

function aspectFor(item: { mediaKind?: string }): Ii1Aspect {
  if (item.mediaKind === "video") return "portrait";
  return "portrait";
}

export default async function ExploreSearchPage() {
  const [designers, feedItems] = await Promise.all([
    listExploreDesigners(48),
    listExploreFeedItems(48),
  ]);

  const pins: Ii1Pin[] = feedItems
    .filter((item) => Boolean(item.mediaUrl))
    .map((item) => ({
      id: item.id,
      title: (item.projectTitle || item.caption || "Process").slice(0, 96),
      handle: item.author.handle,
      src: item.mediaUrl as string,
      aspect: aspectFor(item),
    }));

  const people = designers.map((d) => ({
    handle: d.handle,
    displayName: d.displayName,
    tagline: d.tagline || `${d.publicProjectCount} public project${d.publicProjectCount === 1 ? "" : "s"}`,
    avatarUrl: d.avatarUrl || "",
  }));

  return (
    <Ii1DesktopShell active="search">
      <Ii1SearchMasonry pins={pins} people={people} />
    </Ii1DesktopShell>
  );
}
