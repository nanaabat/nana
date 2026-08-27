import type { PortfolioFeedMoment } from "@/lib/portfolio/explore-feed";
import { resolveMomentMediaRef } from "@/lib/media/moment-media-ref";
import { resolveAvatarPerson } from "@/lib/profile/avatar-url";
import { parseIi1StoredFocal } from "@/lib/morpho/media-focal";
import { normalizeIi1Collage } from "@/lib/morpho/triptych-layout";
import {
  II1_PROCESS_MAX_TYPES,
  clampProcessStamps,
  normalizeIi1Aspect,
  type Ii1Aspect,
  type Ii1MediaKind,
  type Ii1MediaStep,
  type Ii1Post,
  type Ii1ProcessStamp,
} from "@/lib/morpho/post-formats";
import { II1_PORTFOLIO_PAGES } from "@/lib/morpho/ii1-profiles";
import { momentHasVisualContent } from "@/lib/morpho/moment-has-visual";
import { parseIi1ForkParentHandle, isIi1ForkDraftMoment, ii1VisiblePostCaption } from "@/lib/ii1/fork-copy";
import type { ProcessStampRecord } from "@/types/profile";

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

const CHAPTERS = {
  fork: "/product/chapters/fork.png",
  inherit: "/product/chapters/inherit.png",
  rejoin: "/product/chapters/rejoin.png",
} as const;

const DEMO = {
  pavilion: "/ii1/demo/hero-pavilion.png",
  atelier: "/ii1/demo/hero-atelier.png",
  forkVid: "/ii1/demo/process-fork.mp4",
  rejoinVid: "/ii1/demo/process-rejoin.mp4",
} as const;

function media(
  id: string,
  url: string,
  mediaKind: Ii1MediaKind = "image",
  label?: string,
  focal?: Ii1MediaStep["focal"],
  focalMatrix?: Ii1MediaStep["focalMatrix"],
): Ii1MediaStep {
  return {
    id,
    url,
    mediaKind,
    label,
    ...(focal ? { focal } : {}),
    ...(focalMatrix ? { focalMatrix } : {}),
  };
}

function stamp(
  id: string,
  face: Ii1MediaStep,
  options: Ii1MediaStep[],
  label?: string,
): Ii1ProcessStamp {
  const opts = options.length > 0 ? options : [face];
  // Keep face first so option 0 = design at this timestamp
  const withFace = opts[0]?.id === face.id ? opts : [face, ...opts.filter((o) => o.id !== face.id)];
  return { id, label: label ?? face.label, face, options: withFace };
}

function inferAspect(moment: PortfolioFeedMoment): Ii1Aspect {
  return normalizeIi1Aspect(moment.aspect);
}

function inferMediaKind(moment: PortfolioFeedMoment): Ii1MediaKind {
  if (moment.mediaKind === "video") return "video";
  return "image";
}

function toIi1MediaKind(kind?: string): Ii1MediaKind {
  if (kind === "video") return "video";
  return "image";
}

/** Build process matrix from structured DB stamps, else single-step fallback. */
export function processStampsToIi1(
  momentId: string,
  stamps: ProcessStampRecord[] | undefined,
  fallback: { url: string; mediaKind: Ii1MediaKind; label: string; kind?: string },
): Ii1ProcessStamp[] {
  if (stamps && stamps.length > 0) {
    try {
      return clampProcessStamps(
        stamps.map((s, i) => {
          const ownFaceUrl = resolveMomentMediaRef(s.faceMediaUrl);
          const faceId = `${s.id}-face`;
          // Place options by sort_order so sparse Y cells keep their type index.
          // Do not fill T1 holes from face; an X step on T2 must stay empty on T1.
          const options: Ii1MediaStep[] = [];
          const rawOptions = Array.isArray(s.options) ? s.options : [];
          if (rawOptions.length > 0) {
            for (const o of rawOptions) {
              if (!o) continue;
              const idx = Math.max(
                0,
                Math.min(II1_PROCESS_MAX_TYPES - 1, Number(o.sortOrder) || 0),
              );
              const parsed = o.focal ? parseIi1StoredFocal(o.focal) : undefined;
              const url = resolveMomentMediaRef(o.mediaUrl) ?? o.mediaUrl ?? "";
              if (!url && idx !== 0) continue;
              options[idx] = media(
                idx === 0 ? faceId : o.id,
                url,
                toIi1MediaKind(o.mediaKind),
                o.label || s.label,
                parsed?.single,
                parsed?.matrix,
              );
            }
          }
          // Face = own faceMediaUrl, else T1 option. Never borrow post cover into sparse stamps
          // (that filled Look 3 empty cells via filmstrip face fallback).
          const faceUrl =
            ownFaceUrl ||
            options[0]?.url ||
            (rawOptions.length === 0
              ? resolveMomentMediaRef(fallback.url) || fallback.url
              : "");
          const faceKind = toIi1MediaKind(
            s.faceMediaKind ?? (options[0]?.mediaKind || fallback.mediaKind),
          );
          const face = media(faceId, faceUrl, faceKind, s.label);
          if (rawOptions.length === 0 && faceUrl) {
            options[0] = face;
          }
          if (options[0]?.focal) face.focal = options[0].focal;
          if (options[0]?.focalMatrix) face.focalMatrix = options[0].focalMatrix;
          return {
            id: s.id || `${momentId}-t${i}`,
            label: s.label,
            face,
            options,
          };
        }),
      );
    } catch {
      /* malformed stamp rows must not crash Home */
    }
  }

  if (!fallback.url) return [];
  // Plain media posts with no stamp rows stay boardless; behind moments get a BTS cell.
  if (fallback.kind === "behind") {
    const main = media(`${momentId}-main`, fallback.url, fallback.mediaKind, fallback.label);
    return clampProcessStamps([stamp(`${momentId}-t0`, main, [main], "BTS")]);
  }
  return [];
}

/** Map a portfolio / explore moment into an II.I post card model. */
export function momentToIi1Post(moment: PortfolioFeedMoment): Ii1Post | null {
  try {
    // Black caption-only / vault-placeholder tiles are not posts.
    if (
      !momentHasVisualContent({
        mediaUrl: moment.mediaUrl,
        mediaSlides: moment.mediaSlides,
        processStamps: moment.processStamps,
      })
    ) {
      return null;
    }

    const mediaKind = inferMediaKind(moment);
    const aspect = inferAspect(moment);
    const mainUrl = resolveMomentMediaRef(moment.mediaUrl) ?? "";
    const mainLabel = moment.projectTitle ?? "COMPLETE";
    const main = media(`${moment.id}-main`, mainUrl, mediaKind, mainLabel);
    const slides =
      moment.mediaSlides && moment.mediaSlides.length > 0
        ? moment.mediaSlides.map((s, i) =>
            media(
              `${moment.id}-slide-${i}`,
              resolveMomentMediaRef(s.url) ?? s.url ?? "",
              s.mediaKind === "video" ? "video" : "image",
              mainLabel,
            ),
          )
        : mainUrl
          ? [main]
          : [];

    const process = processStampsToIi1(moment.id, moment.processStamps, {
      url: mainUrl,
      mediaKind,
      label: mainLabel,
      kind: moment.kind,
    });

    const author = resolveAvatarPerson(moment.author);
    const collaborators = moment.collaborators
      ?.map((c) => resolveAvatarPerson(c))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    const repostedBy = resolveAvatarPerson(moment.repostedBy);
    const likedBy = resolveAvatarPerson(moment.likedBy);
    const forkParentHandle =
      moment.forkParentAuthor?.handle?.trim().replace(/^@+/, "") ||
      parseIi1ForkParentHandle(moment.caption) ||
      undefined;
    const bodyCaption = ii1VisiblePostCaption(moment.caption);

    const base = {
      id: moment.id,
      aspect,
      slides: slides.length > 0 ? slides : undefined,
      process,
      caption: bodyCaption,
      createdAt: moment.createdAt,
      author,
      href: moment.projectId ? `/projects/${moment.projectId}#chronicle` : undefined,
      projectId: moment.projectId,
      projectTitle: moment.projectTitle,
      /** + create has no vault; chronicle/vault posts hug. CAD-bound create also has projectId and hugs until an explicit flag exists. */
      frameLocked: !moment.projectId,
      viewerRelation: moment.viewerRelation,
      viewerFollowing: moment.viewerFollowing,
      feedLens: moment.feedLens,
      processContinued: moment.processContinued,
      pinnedAt: moment.pinnedAt ?? null,
      canAddProcess: moment.canAddProcess,
      collabMode: moment.collabMode,
      feedLayout: moment.feedLayout,
      collage: normalizeIi1Collage(moment.collage),
      laneAssignments: moment.laneAssignments,
      collaborators,
      viewerForkProjectId: moment.viewerForkProjectId,
      viewerZipStatus: moment.viewerZipStatus,
      forkParentMomentId: moment.forkParentMomentId ?? undefined,
      forkParentHandle,
      forkParentAvatarUrl: moment.forkParentAuthor?.avatarUrl,
      forkParentDisplayName: moment.forkParentAuthor?.displayName,
      isForkDraft: isIi1ForkDraftMoment(moment),
      taggedPeople: moment.taggedPeople,
      assignedLane: moment.assignedLane,
      repostedBy,
      likedBy,
      repostOf: moment.repostOfTargetId
        ? {
            targetId: moment.repostOfTargetId,
            originalHandle: moment.originalAuthorHandle,
          }
        : undefined,
      likes: moment.likes,
      saves: moment.saves,
      reposts: moment.reposts,
      forks: moment.forks,
      comments: moment.comments,
      views: moment.views,
      likedOf: moment.likedOfTargetId
        ? {
            targetId: moment.likedOfTargetId,
            originalHandle: moment.originalAuthorHandle,
          }
        : undefined,
    };

    if (!mainUrl) {
      return {
        ...base,
        mediaKind: "image" as const,
        main: media(`${moment.id}-main`, "", "image", moment.projectTitle ?? "Post"),
        caption: bodyCaption || moment.projectTitle || "Chronicle",
      };
    }

    return {
      ...base,
      mediaKind,
      main,
    };
  } catch {
    return null;
  }
}

/** Demo posts: X = shared steps over time; Y = type tracks (max 3) at each step. */
export const II1_DEMO_POSTS: Ii1Post[] = [
  {
    id: "ii1-demo-portfolio-pdf",
    aspect: "landscape",
    frameLocked: true,
    mediaKind: "pdf",
    main: media("pdf-main", II1_PORTFOLIO_PAGES[0], "pdf", "Portfolio"),
    pdfPages: [...II1_PORTFOLIO_PAGES],
    pdfTitle: "Turkson · MArch I FDA Portfolio",
    process: [
      stamp(
        "pdf-t0",
        media("pf0", II1_PORTFOLIO_PAGES[0], "image", "COVER"),
        [
          media("pf0", II1_PORTFOLIO_PAGES[0], "image", "COVER"),
          media("pf0b", II1_PORTFOLIO_PAGES[1], "image", "BTS"),
          media("pf0c", DEMO.pavilion, "image", "BTS"),
        ],
        "COVER",
      ),
      stamp(
        "pdf-t1",
        media("pf1", II1_PORTFOLIO_PAGES[2], "image", "PROJECT"),
        [
          media("pf1", II1_PORTFOLIO_PAGES[2], "image", "PROJECT"),
          media("pf1b", II1_PORTFOLIO_PAGES[3], "image", "BTS"),
          media("pf1c", CHAPTERS.fork, "image", "BTS"),
        ],
        "PROJECT",
      ),
      stamp(
        "pdf-t2",
        media("pf2", II1_PORTFOLIO_PAGES[5], "image", "DETAIL"),
        [
          media("pf2", II1_PORTFOLIO_PAGES[5], "image", "DETAIL"),
          media("pf2b", II1_PORTFOLIO_PAGES[6], "image", "BTS"),
        ],
        "DETAIL",
      ),
      stamp(
        "pdf-t3",
        media("pf3", II1_PORTFOLIO_PAGES[8], "image", "COMPLETE"),
        [
          media("pf3", II1_PORTFOLIO_PAGES[8], "image", "COMPLETE"),
          media("pf3b", II1_PORTFOLIO_PAGES[9], "image", "BTS"),
        ],
        "COMPLETE",
      ),
    ],
    caption: "Upload a PDF portfolio: it flips like a book on II.I. Scrub BTS at each stamp.",
    createdAt: new Date(Date.now() - 3600000).toISOString(),
    author: {
      handle: "nanaabat",
      displayName: "Nana Aba Turkson",
      avatarUrl: "/ii1/demo/avatar-archivist.png",
    },
    likes: 412,
    comments: 47,
  },
  {
    id: "ii1-demo-archivist",
    aspect: "landscape",
    frameLocked: true,
    mediaKind: "image",
    main: media("arch-main", DEMO.pavilion, "image", "COMPLETE"),
    process: [
      stamp(
        "arch-t0",
        media("a0", CHAPTERS.fork, "image", "SKETCH"),
        [
          media("a0", CHAPTERS.fork, "image", "SKETCH"),
          media("a0b", FASHION.raw, "image", "BTS"),
          media("a0c", GAME.rewind, "image", "BTS"),
        ],
        "SKETCH",
      ),
      stamp(
        "arch-t1",
        media("a1", GAME.rewind, "image", "BLOCKOUT"),
        [
          media("a1", GAME.rewind, "image", "BLOCKOUT"),
          media("a1b", GAME.scrub, "image", "BTS"),
          media("a1c", DEMO.pavilion, "image", "BTS"),
        ],
        "BLOCKOUT",
      ),
      stamp(
        "arch-t2",
        media("a2", GAME.scrub, "image", "BUILD"),
        [
          media("a2", GAME.scrub, "image", "BUILD"),
          media("a2b", FASHION.merge, "image", "BTS"),
          media("a2c", CHAPTERS.inherit, "image", "BTS"),
        ],
        "BUILD",
      ),
      stamp(
        "arch-t3",
        media("a3", GAME.compare, "image", "REFINE"),
        [
          media("a3", GAME.compare, "image", "REFINE"),
          media("a3b", FASHION.shoes, "image", "BTS"),
          media("a3c", GAME.polished, "image", "BTS"),
        ],
        "REFINE",
      ),
      stamp(
        "arch-t4",
        media("a4", DEMO.pavilion, "image", "COMPLETE"),
        [
          media("a4", DEMO.pavilion, "image", "COMPLETE"),
          media("a4b", CHAPTERS.rejoin, "image", "BTS"),
          media("a4c", FASHION.looks, "image", "BTS"),
        ],
        "COMPLETE",
      ),
    ],
    caption: "Isolation as a form. Silence as material. Built to observe. Made to endure.",
    createdAt: new Date(Date.now() - 2 * 3600000).toISOString(),
    author: {
      handle: "archivist",
      displayName: "The Archivist",
      avatarUrl: "/ii1/demo/avatar-archivist.png",
    },
    likes: 248,
    comments: 19,
  },
  {
    id: "ii1-demo-fork-video",
    aspect: "portrait",
    frameLocked: true,
    mediaKind: "video",
    main: media("fork-vid", DEMO.forkVid, "video", "FORK"),
    process: [
      stamp(
        "fv0",
        media("fv0", CHAPTERS.fork, "image", "SKETCH"),
        [media("fv0", CHAPTERS.fork, "image", "SKETCH"), media("fv0b", FASHION.raw, "image", "BTS")],
        "SKETCH",
      ),
      stamp(
        "fv1",
        media("fv1", DEMO.forkVid, "video", "MOTION"),
        [media("fv1", DEMO.forkVid, "video", "MOTION"), media("fv1b", CHAPTERS.inherit, "image", "BTS")],
        "MOTION",
      ),
      stamp(
        "fv2",
        media("fv2", DEMO.rejoinVid, "video", "REJOIN"),
        [media("fv2", DEMO.rejoinVid, "video", "REJOIN"), media("fv2b", CHAPTERS.rejoin, "image", "BTS")],
        "REJOIN",
      ),
    ],
    caption: "Higgsfield process motion: fork the chapter, then rejoin the line.",
    createdAt: new Date(Date.now() - 4 * 3600000).toISOString(),
    author: {
      handle: "studioii",
      displayName: "Studio II.I",
      avatarUrl: "/product/chapters/fork.png",
    },
    likes: 331,
    comments: 28,
  },
  {
    id: "ii1-demo-atelier",
    aspect: "portrait",
    frameLocked: true,
    mediaKind: "image",
    main: media("atelier-main", DEMO.atelier, "image", "COMPLETE"),
    process: [
      stamp(
        "at-t0",
        media("d0", FASHION.dresses, "image", "SKETCH"),
        [
          media("d0", FASHION.dresses, "image", "SKETCH"),
          media("d0b", FASHION.raw, "image", "BTS"),
          media("d0c", GAME.scrub, "image", "BTS"),
        ],
        "SKETCH",
      ),
      stamp(
        "at-t1",
        media("d1", FASHION.shoes, "image", "BUILD"),
        [
          media("d1", FASHION.shoes, "image", "BUILD"),
          media("d1b", GAME.rewind, "image", "BTS"),
          media("d1c", CHAPTERS.fork, "image", "BTS"),
        ],
        "BUILD",
      ),
      stamp(
        "at-t2",
        media("d2", FASHION.merge, "image", "REFINE"),
        [
          media("d2", FASHION.merge, "image", "REFINE"),
          media("d2b", FASHION.raw, "image", "BTS"),
          media("d2c", GAME.compare, "image", "BTS"),
        ],
        "REFINE",
      ),
      stamp(
        "at-t3",
        media("d3", DEMO.atelier, "image", "COMPLETE"),
        [
          media("d3", DEMO.atelier, "image", "COMPLETE"),
          media("d3b", CHAPTERS.rejoin, "image", "BTS"),
          media("d3c", GAME.polished, "image", "BTS"),
        ],
        "COMPLETE",
      ),
    ],
    caption: "Atelier merge: dresses meet shoes on one Morphline.",
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    author: {
      handle: "ateliermora",
      displayName: "Atelier Mora",
      avatarUrl: "/product/fashion-merge/01-collection-dresses.png",
    },
    likes: 128,
    comments: 14,
  },
  {
    id: "ii1-demo-story",
    aspect: "story",
    frameLocked: true,
    mediaKind: "image",
    main: media("story-main", FASHION.dresses, "image", "COMPLETE"),
    process: [
      stamp(
        "st-t0",
        media("s0", FASHION.dresses, "image", "SKETCH"),
        [
          media("s0", FASHION.dresses, "image", "SKETCH"),
          media("s0b", FASHION.raw, "image", "BTS"),
        ],
        "SKETCH",
      ),
      stamp(
        "st-t1",
        media("s1", FASHION.merge, "image", "BUILD"),
        [
          media("s1", FASHION.merge, "image", "BUILD"),
          media("s1b", GAME.scrub, "image", "BTS"),
        ],
        "BUILD",
      ),
      stamp(
        "st-t2",
        media("s2", CHAPTERS.rejoin, "image", "REFINE"),
        [
          media("s2", CHAPTERS.rejoin, "image", "REFINE"),
          media("s2b", GAME.rewind, "image", "BTS"),
        ],
        "REFINE",
      ),
      stamp(
        "st-t3",
        media("s3", FASHION.looks, "image", "COMPLETE"),
        [
          media("s3", FASHION.looks, "image", "COMPLETE"),
          media("s3b", GAME.polished, "image", "BTS"),
        ],
        "COMPLETE",
      ),
    ],
    caption: "Story format: scrub the process under the frame.",
    createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
    author: { handle: "studioii", displayName: "Studio II.I", avatarUrl: "/product/chapters/fork.png" },
    likes: 204,
    comments: 31,
  },
];

export function isIi1DemoPostId(id: string): boolean {
  return id.startsWith("ii1-demo-");
}

export function getIi1DemoPost(id: string): Ii1Post | null {
  return II1_DEMO_POSTS.find((post) => post.id === id) ?? null;
}

export function momentsToIi1Posts(
  moments: PortfolioFeedMoment[],
  opts?: { includeDemoWhenEmpty?: boolean; prependDemo?: boolean },
): Ii1Post[] {
  const list = Array.isArray(moments) ? moments : [];
  const mapped = list
    .map((m) => {
      try {
        return momentToIi1Post(m);
      } catch {
        return null;
      }
    })
    .filter((p): p is Ii1Post => p != null);

  // Never inject demos ahead of real posts (broken auto-scrub + fake feed noise).
  if (mapped.length === 0 && (opts?.prependDemo || opts?.includeDemoWhenEmpty === true)) {
    return II1_DEMO_POSTS;
  }
  return mapped;
}
