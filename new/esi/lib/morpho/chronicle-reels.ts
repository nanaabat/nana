import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";

/** One vault card in the Chronicle Reels rail (Discover). */
export type ChronicleReelItem = {
  /** Stable key: project id. */
  id: string;
  projectId: string;
  /** Source II.I moment id (for engagement + process scrub). */
  momentId: string;
  title: string;
  caption?: string;
  mediaUrl?: string;
  mediaKind?: "photo" | "video";
  createdAt: string;
  author: {
    handle: string;
    displayName: string;
    avatarUrl?: string;
  };
  forks?: number;
  /** True when this reel came from a vault-linked II.I moment (CAD attach path). */
  hasAttachedVault: boolean;
};

function scoreItem(item: ExploreFeedItem): number {
  const media = item.mediaUrl ? 2 : 0;
  const process = Math.min(4, item.processStamps?.length ?? 0) * 0.35;
  return media + process + Date.parse(item.createdAt) / 1e15;
}

/**
 * Build Reels inventory: public vaults only, one moment per project.
 * Prefers the freshest vault-linked moment with media + process depth (scrub + CAD fork).
 */
export function exploreItemsToChronicleMoments(
  items: ExploreFeedItem[],
  limit = 48,
): ExploreFeedItem[] {
  const byProject = new Map<string, ExploreFeedItem>();

  for (const item of items) {
    const projectId = item.projectId?.trim();
    if (!projectId) continue;
    if (item.id.startsWith("ii1-demo-")) continue;

    const prev = byProject.get(projectId);
    if (!prev || scoreItem(item) >= scoreItem(prev)) {
      byProject.set(projectId, item);
    }
  }

  return [...byProject.values()]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

/** Thin reel meta (tests / legacy). Prefer exploreItemsToChronicleMoments for UI. */
export function exploreItemsToChronicleReels(
  items: ExploreFeedItem[],
  limit = 48,
): ChronicleReelItem[] {
  return exploreItemsToChronicleMoments(items, limit).map((item) => {
    const projectId = item.projectId!.trim();
    return {
      id: projectId,
      projectId,
      momentId: item.id,
      title:
        (item.projectTitle || item.caption || "Chronicle").trim().slice(0, 96) || "Chronicle",
      caption: item.caption?.trim() || undefined,
      mediaUrl: item.mediaUrl || undefined,
      mediaKind: item.mediaKind === "video" ? "video" : item.mediaUrl ? "photo" : undefined,
      createdAt: item.createdAt,
      author: {
        handle: item.author.handle,
        displayName: item.author.displayName || item.author.handle,
        avatarUrl: item.author.avatarUrl,
      },
      forks: item.forks,
      hasAttachedVault: true,
    };
  });
}
