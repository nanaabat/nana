import { resolveMomentMediaRef } from "@/lib/media/moment-media-ref";
import type { Ii1Aspect, Ii1MediaKind, Ii1Post } from "@/lib/morpho/post-formats";
import { normalizeIi1Aspect } from "@/lib/morpho/post-formats";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

export type Ii1Pin = {
  id: string;
  title: string;
  handle: string;
  src: string;
  aspect: Ii1Aspect;
  mediaKind?: Ii1MediaKind;
  /** Optional detail shown when the pin expands */
  caption?: string;
  displayName?: string;
  avatarUrl?: string;
  createdAt?: string;
  /** Public vault / Time Machine project: enables Fork */
  projectId?: string;
};

/** Minimal II.I post model for immersive open from search pins. */
export function pinToIi1Post(pin: Ii1Pin): Ii1Post {
  const src = resolveMomentMediaRef(pin.src) ?? pin.src;
  const mediaKind: Ii1MediaKind =
    pin.mediaKind ?? (/\.(mp4|webm|mov)(\?|$)/i.test(src) ? "video" : "image");
  const face = { id: `${pin.id}-main`, url: src, mediaKind };
  return {
    id: pin.id,
    aspect: pin.aspect,
    mediaKind,
    main: face,
    process: [
      {
        id: `${pin.id}-t0`,
        face,
        options: [face],
      },
    ],
    caption: pin.caption || pin.title || "",
    createdAt: pin.createdAt || new Date().toISOString(),
    author: {
      handle: pin.handle,
      displayName: pin.displayName,
      avatarUrl: sanitizeAvatarUrl(pin.avatarUrl) ?? undefined,
    },
    projectId: pin.projectId,
    projectTitle: pin.title,
  };
}

function aspectFromItem(item: {
  mediaKind?: string | null;
  aspect?: string | null;
}): Ii1Aspect {
  if (item.aspect) return normalizeIi1Aspect(item.aspect);
  if (item.mediaKind === "video") return "portrait";
  return "portrait";
}

/** Map explore feed rows into search / Discover masonry pins. */
export function exploreItemsToPins(
  feedItems: Array<{
    id: string;
    mediaUrl?: string | null;
    mediaKind?: string | null;
    aspect?: string | null;
    projectTitle?: string | null;
    caption?: string | null;
    createdAt?: string;
    projectId?: string | null;
    author: {
      handle: string;
      displayName?: string | null;
      avatarUrl?: string | null;
    };
  }>,
): Ii1Pin[] {
  return feedItems
    .filter((item) => {
      const url = typeof item.mediaUrl === "string" ? item.mediaUrl.trim() : "";
      return url.length > 0 && !/^data:image\/(?:gif|png|jpeg|webp);base64,?$/i.test(url);
    })
    .map((item) => {
      const raw = (item.mediaUrl as string).trim();
      const handle = item.author?.handle?.trim() || "unknown";
      return {
        id: item.id,
        title: (item.projectTitle || item.caption || "Process").slice(0, 96),
        caption: item.caption || undefined,
        handle,
        displayName: item.author?.displayName ?? undefined,
        avatarUrl: sanitizeAvatarUrl(item.author?.avatarUrl) ?? undefined,
        src: resolveMomentMediaRef(raw) ?? raw,
        aspect: aspectFromItem(item),
        mediaKind: item.mediaKind === "video" ? "video" : "image",
        createdAt: item.createdAt,
        projectId: item.projectId ?? undefined,
      };
    });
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
