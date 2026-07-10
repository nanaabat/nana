import type { PortfolioFeedMoment } from "@/lib/portfolio/explore-feed";
import {
  type Ii1Aspect,
  type Ii1MediaKind,
  type Ii1MediaStep,
  type Ii1Post,
  type Ii1ProcessLane,
} from "@/lib/morpho/post-formats";

const FASHION = {
  dresses: "/product/fashion-merge/01-collection-dresses.png",
  shoes: "/product/fashion-merge/02-james-shoes.png",
  raw: "/product/fashion-merge/02-raw.png",
  merge: "/product/fashion-merge/03-merge-unified.png",
  looks: "/product/fashion-merge/04-complete-looks.png",
} as const;

const GAME = {
  rewind: "/product/game-world/01-rewind-v40.png",
  scrub: "/product/game-world/02-scrub-versions.png",
  polished: "/product/game-world/03-v80-polished.png",
  compare: "/product/game-world/04-compare-options.png",
} as const;

function step(id: string, url: string, mediaKind: Ii1MediaKind = "image", label?: string): Ii1MediaStep {
  return { id, url, mediaKind, label };
}

function inferAspect(_moment: PortfolioFeedMoment): Ii1Aspect {
  return "portrait";
}

function inferMediaKind(moment: PortfolioFeedMoment): Ii1MediaKind {
  if (moment.mediaKind === "video") return "video";
  return "image";
}

function lanesFromMoment(moment: PortfolioFeedMoment, main: Ii1MediaStep): Ii1ProcessLane[] {
  const design: Ii1ProcessLane = {
    id: "design",
    label: "Design",
    steps: [main],
  };
  const bts: Ii1ProcessLane = {
    id: "bts",
    label: "BTS",
    steps: [],
  };

  if (moment.kind === "behind" && moment.mediaUrl) {
    bts.steps = [main];
  }

  return [design, bts];
}

/** Map a portfolio / explore moment into an II.I post card model. */
export function momentToIi1Post(moment: PortfolioFeedMoment): Ii1Post | null {
  if (!moment.mediaUrl && !(moment.projectId && moment.projectTitle)) {
    return null;
  }

  const mediaKind = inferMediaKind(moment);
  const aspect = inferAspect(moment);
  const mainUrl = moment.mediaUrl ?? "";
  const main = step(
    `${moment.id}-main`,
    mainUrl,
    mediaKind,
    moment.projectTitle ?? undefined,
  );

  if (!mainUrl) {
    // Chronicle-only: still render a card shell with caption; main stays empty placeholder.
    return {
      id: moment.id,
      aspect,
      mediaKind: "image",
      main: step(`${moment.id}-main`, "", "image", moment.projectTitle),
      lanes: [
        { id: "design", label: "Design", steps: [] },
        { id: "bts", label: "BTS", steps: [] },
      ],
      caption: moment.caption || moment.projectTitle || "Chronicle",
      createdAt: moment.createdAt,
      author: moment.author,
      href: moment.projectId ? `/projects/${moment.projectId}` : undefined,
    };
  }

  return {
    id: moment.id,
    aspect,
    mediaKind,
    main,
    lanes: lanesFromMoment(moment, main),
    caption: moment.caption,
    createdAt: moment.createdAt,
    author: moment.author,
    href: moment.projectId ? `/projects/${moment.projectId}` : undefined,
  };
}

/** Rich demo posts so /explore and empty profiles show the settled card. */
export const II1_DEMO_POSTS: Ii1Post[] = [
  {
    id: "ii1-demo-atelier",
    aspect: "portrait",
    mediaKind: "image",
    main: step("atelier-main", FASHION.looks, "image", "Complete looks"),
    lanes: [
      {
        id: "design",
        label: "Design",
        steps: [
          step("d1", FASHION.dresses, "image", "Collection"),
          step("d2", FASHION.shoes, "image", "Shoes"),
          step("d3", FASHION.merge, "image", "Merge"),
          step("d4", FASHION.looks, "image", "Looks"),
        ],
      },
      {
        id: "bts",
        label: "BTS",
        steps: [
          step("b1", FASHION.raw, "image", "Raw"),
          step("b2", GAME.rewind, "image", "Studio"),
          step("b3", GAME.scrub, "image", "Scrub"),
        ],
      },
    ],
    caption: "Atelier merge — dresses meet shoes on one Morphline.",
    createdAt: new Date().toISOString(),
    author: { handle: "ateliermora", displayName: "Atelier Mora" },
    likes: 128,
    comments: 14,
  },
  {
    id: "ii1-demo-game",
    aspect: "landscape",
    mediaKind: "image",
    main: step("game-main", GAME.polished, "image", "v80"),
    lanes: [
      {
        id: "design",
        label: "Design",
        steps: [
          step("g1", GAME.rewind, "image", "v40"),
          step("g2", GAME.scrub, "image", "Scrub"),
          step("g3", GAME.polished, "image", "v80"),
          step("g4", GAME.compare, "image", "Compare"),
        ],
      },
      {
        id: "bts",
        label: "BTS",
        steps: [
          step("gb1", GAME.compare, "image", "Options"),
          step("gb2", FASHION.raw, "image", "Hands"),
        ],
      },
    ],
    caption: "Rewind the world — scrub v40 → v80 without losing the line.",
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    author: { handle: "neoworld", displayName: "Neo World" },
    likes: 86,
    comments: 9,
  },
  {
    id: "ii1-demo-story",
    aspect: "story",
    mediaKind: "image",
    main: step("story-main", FASHION.dresses, "image", "Drop"),
    lanes: [
      {
        id: "design",
        label: "Design",
        steps: [
          step("s1", FASHION.dresses, "image", "Sketch"),
          step("s2", FASHION.merge, "image", "Build"),
          step("s3", FASHION.looks, "image", "Drop"),
        ],
      },
      {
        id: "bts",
        label: "BTS",
        steps: [
          step("sb1", GAME.scrub, "image", "Timorph"),
          step("sb2", FASHION.raw, "image", "Floor"),
        ],
      },
    ],
    caption: "Story format — process on the bottom scrubber.",
    createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
    author: { handle: "studioii", displayName: "Studio II.I" },
    likes: 204,
    comments: 31,
  },
];

export function momentsToIi1Posts(
  moments: PortfolioFeedMoment[],
  opts?: { includeDemoWhenEmpty?: boolean; prependDemo?: boolean },
): Ii1Post[] {
  const mapped = moments
    .map(momentToIi1Post)
    .filter((p): p is Ii1Post => p != null);

  if (opts?.prependDemo) {
    return [...II1_DEMO_POSTS, ...mapped];
  }
  if (mapped.length === 0 && opts?.includeDemoWhenEmpty !== false) {
    return II1_DEMO_POSTS;
  }
  return mapped;
}
