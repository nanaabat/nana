import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";

/** One vault card in the Chronicle Reels rail (Discover). */
export type ChronicleReelItem = {
  /** Stable key: project id. */
  id: string;
  projectId: string;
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

/**
 * Build Reels inventory: public vaults only, one card per project.
 * Prefers the freshest moment that attached that vault (cover + CAD fork path).
 */
export function exploreItemsToChronicleReels(
  items: ExploreFeedItem[],
  limit = 48,
): ChronicleReelItem[] {
  const byProject = new Map<string, ChronicleReelItem>();

  for (const item of items) {
    const projectId = item.projectId?.trim();
    if (!projectId) continue;
    if (item.id.startsWith("ii1-demo-")) continue;

    const title =
      (item.projectTitle || item.caption || "Chronicle").trim().slice(0, 96) || "Chronicle";
    const next: ChronicleReelItem = {
      id: projectId,
      projectId,
      title,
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

    const prev = byProject.get(projectId);
    if (!prev) {
      byProject.set(projectId, next);
      continue;
    }
    // Prefer a card with media; then fresher surface time.
    const prevScore = (prev.mediaUrl ? 2 : 0) + Date.parse(prev.createdAt) / 1e15;
    const nextScore = (next.mediaUrl ? 2 : 0) + Date.parse(next.createdAt) / 1e15;
    if (nextScore >= prevScore) byProject.set(projectId, next);
  }

  return [...byProject.values()]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}
