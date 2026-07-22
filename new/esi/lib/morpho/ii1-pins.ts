import type { Ii1Aspect } from "@/lib/morpho/post-formats";

export type Ii1Pin = {
  id: string;
  title: string;
  handle: string;
  src: string;
  aspect: Ii1Aspect;
  /** Optional detail shown when the pin expands */
  caption?: string;
  displayName?: string;
  createdAt?: string;
  /** Public vault / Time Machine project: enables Fork */
  projectId?: string;
};

/** Map explore feed rows into search / Discover masonry pins. */
export function exploreItemsToPins(
  feedItems: Array<{
    id: string;
    mediaUrl?: string | null;
    mediaKind?: string | null;
    projectTitle?: string | null;
    caption?: string | null;
    createdAt?: string;
    projectId?: string | null;
    author: { handle: string; displayName?: string | null };
  }>,
): Ii1Pin[] {
  return feedItems
    .filter((item) => Boolean(item.mediaUrl))
    .map((item) => ({
      id: item.id,
      title: (item.projectTitle || item.caption || "Process").slice(0, 96),
      caption: item.caption || undefined,
      handle: item.author.handle,
      displayName: item.author.displayName ?? undefined,
      src: item.mediaUrl as string,
      aspect: (item.mediaKind === "video" ? "portrait" : "portrait") as Ii1Aspect,
      createdAt: item.createdAt,
      projectId: item.projectId ?? undefined,
    }));
}

/** Mixed portrait + landscape pins for the II.I search masonry. */
export const II1_SEARCH_PINS: Ii1Pin[] = [
  {
    id: "p1",
    title: "Complete looks: atelier merge",
    handle: "ateliermora",
    src: "/product/fashion-merge/04-complete-looks.png",
    aspect: "portrait",
  },
  {
    id: "p2",
    title: "Rewind the world · v40",
    handle: "neoworld",
    src: "/product/game-world/01-rewind-v40.png",
    aspect: "landscape",
  },
  {
    id: "p3",
    title: "Collection dresses",
    handle: "ateliermora",
    src: "/product/fashion-merge/01-collection-dresses.png",
    aspect: "portrait",
  },
  {
    id: "p4",
    title: "Scrub versions side by side",
    handle: "neoworld",
    src: "/product/game-world/02-scrub-versions.png",
    aspect: "landscape",
  },
  {
    id: "p5",
    title: "Fork the chapter",
    handle: "studioii",
    src: "/product/chapters/fork.png",
    aspect: "portrait",
  },
  {
    id: "p6",
    title: "v80 polished pass",
    handle: "neoworld",
    src: "/product/game-world/03-v80-polished.png",
    aspect: "landscape",
  },
  {
    id: "p7",
    title: "James shoes study",
    handle: "ateliermora",
    src: "/product/fashion-merge/02-james-shoes.png",
    aspect: "portrait",
  },
  {
    id: "p8",
    title: "Compare options wipe",
    handle: "neoworld",
    src: "/product/game-world/04-compare-options.png",
    aspect: "landscape",
  },
  {
    id: "p9",
    title: "Inherit the line",
    handle: "studioii",
    src: "/product/chapters/inherit.png",
    aspect: "portrait",
  },
  {
    id: "p10",
    title: "Merge unified",
    handle: "ateliermora",
    src: "/product/fashion-merge/03-merge-unified.png",
    aspect: "landscape",
  },
  {
    id: "p11",
    title: "Rejoin after the fork",
    handle: "studioii",
    src: "/product/chapters/rejoin.png",
    aspect: "portrait",
  },
  {
    id: "p12",
    title: "Raw studio floor",
    handle: "archivist",
    src: "/product/fashion-merge/02-raw.png",
    aspect: "portrait",
  },
  {
    id: "p13",
    title: "Fork landscape still",
    handle: "studioii",
    src: "/product/chapters/fork-landscape.png",
    aspect: "landscape",
  },
  {
    id: "p14",
    title: "Inherit landscape",
    handle: "studioii",
    src: "/product/chapters/inherit-landscape.png",
    aspect: "landscape",
  },
  {
    id: "p15",
    title: "Rejoin landscape",
    handle: "studioii",
    src: "/product/chapters/rejoin-landscape.png",
    aspect: "landscape",
  },
  {
    id: "p16",
    title: "Story drop: dresses",
    handle: "studioii",
    src: "/product/fashion-merge/01-collection-dresses.png",
    aspect: "story",
  },
];
