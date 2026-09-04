import { buildPublicPortfolioFeed } from "@/lib/portfolio/build-public-feed";
import type { ExploreFeedAuthor, ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import {
  listPublicMomentsForUser,
  listPublicProjectsForUser,
  filterMomentsForViewer,
  momentFeedAt,
  momentProcessContinued,
} from "@/lib/db/profiles";
import { countCommentsForMoments } from "@/lib/db/ii1-comments";
import { countEngagementForTargets, listRecentLikesFromFollowing } from "@/lib/db/ii1-engagement";
import { listRecentPublicReposts } from "@/lib/db/ii1-reposts";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { buildViewerAuthorStates, getViewerEdgeState, listFollowingUsers } from "@/lib/db/social-edges";
import { likeFeedItemId, parseRepostFeedItemId, repostFeedItemId } from "@/lib/social/repost-rules";
import { diversifyExploreFeed } from "@/lib/social/explore-feed-diversity";
import { rankExploreFeedItems } from "@/lib/social/explore-feed-rank";
import { feedSurfaceIso, passesForYouHardExpiry } from "@/lib/social/feed-for-you";
import {
  buildViewerAuthorAffinityByHandle,
  listLessLikeThisAuthorIds,
} from "@/lib/db/feed-viewer-taste";
import { listBlockedUserIds } from "@/lib/db/content-moderation";
import { assignedLaneForUser, listLaneAssignmentsForMoments, type LaneAssignment } from "@/lib/db/moment-lane-collab";
import { listTagsForMoments, type MomentTagPerson } from "@/lib/db/ii1-moment-tags";
import { attachProcessStampsToMoments } from "@/lib/db/process-stamps";
import { mapLatestZipStatusByChildProject } from "@/lib/db/zips";
import { shapeExploreFeedForViewer, type ShapedExploreItem } from "@/lib/social/relationship-feed";
import type { MomentKind, MomentMediaKind } from "@/types/profile";

function isMissingTable(message: string): boolean {
  return /esi_profiles|esi_profile_moments|relation|does not exist/i.test(message);
}

async function enrichExploreItems(
  items: ShapedExploreItem[],
  viewerUserId: string | null,
): Promise<ShapedExploreItem[]> {
  if (items.length === 0) return items;

  let blocked = new Set<string>();
  if (viewerUserId) {
    try {
      blocked = await listBlockedUserIds(viewerUserId);
    } catch {
      /* unmigrated */
    }
  }

  const filtered = blocked.size
    ? items.filter((item) => !item.author.userId || !blocked.has(item.author.userId))
    : items;

  const laneIds = filtered
    .filter((i) => i.collabMode === "lane_triptych")
    .map((i) => i.id);
  let laneByMoment = new Map<string, LaneAssignment[]>();
  if (laneIds.length > 0) {
    try {
      laneByMoment = await listLaneAssignmentsForMoments(laneIds);
    } catch {
      /* unmigrated */
    }
  }

  let collabByMoment = new Map<
    string,
    Array<{ userId: string; handle?: string; displayName?: string; avatarUrl?: string }>
  >();
  try {
    const { listAcceptedPostCollaboratorsForMoments } = await import(
      "@/lib/db/moment-collab-invites"
    );
    const raw = await listAcceptedPostCollaboratorsForMoments(
      filtered.map((i) => realMomentId(i.id)),
    );
    for (const [momentId, list] of raw) {
      collabByMoment.set(
        momentId,
        list.map((c) => ({
          userId: c.userId,
          handle: c.handle,
          displayName: c.displayName,
          avatarUrl: c.avatarUrl,
        })),
      );
    }
  } catch {
    /* unmigrated */
  }

  const forkCache = new Map<string, string | undefined>();
  const admin = createSupabaseServiceRoleClient();

  // Batch unique parent → viewer fork lookups (avoid N+1 RTT that hangs mobile SSR).
  if (viewerUserId && admin) {
    const parentIds = [
      ...new Set(
        filtered
          .map((item) => item.projectId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    await Promise.all(
      parentIds.map(async (parentId) => {
        try {
          const { data: forkRow } = await admin
            .from("projects")
            .select("id")
            .eq("owner_id", viewerUserId)
            .eq("fork_parent_id", parentId)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          forkCache.set(parentId, forkRow?.id ? String(forkRow.id) : undefined);
        } catch {
          forkCache.set(parentId, undefined);
        }
      }),
    );
  }

  const enriched: ShapedExploreItem[] = [];
  for (const item of filtered) {
    const sourceId = realMomentId(item.id);
    const laneAssignments = laneByMoment.get(item.id) ?? laneByMoment.get(sourceId);
    let assignedLane: number | null = null;
    if (viewerUserId && item.collabMode === "lane_triptych") {
      try {
        assignedLane = await assignedLaneForUser(item.id, viewerUserId);
      } catch {
        assignedLane = null;
      }
    }
    const viewerForkProjectId =
      viewerUserId && item.projectId ? forkCache.get(item.projectId) : undefined;
    enriched.push({
      ...item,
      laneAssignments: laneAssignments?.map((l) => ({
        typeIndex: l.typeIndex,
        userId: l.userId,
        handle: l.handle,
        displayName: l.displayName,
        avatarUrl: l.avatarUrl,
      })),
      collaborators: collabByMoment.get(sourceId) ?? collabByMoment.get(item.id),
      assignedLane,
      viewerForkProjectId,
    });
  }

  let zipByChild = new Map<string, import("@/lib/db/zips").ZipStatus>();
  try {
    const forkIds = [
      ...new Set(enriched.map((i) => i.viewerForkProjectId).filter(Boolean)),
    ] as string[];
    if (forkIds.length > 0) {
      zipByChild = await mapLatestZipStatusByChildProject(forkIds);
    }
  } catch {
    /* unmigrated */
  }

  const withZip = enriched.map((item) => ({
    ...item,
    viewerZipStatus: item.viewerForkProjectId
      ? zipByChild.get(item.viewerForkProjectId)
      : undefined,
  }));

  const stampSource = withZip.map((item) => ({
    ...item,
    id: item.repostOfTargetId || item.likedOfTargetId || realMomentId(item.id),
  }));
  let withStamps = stampSource;
  try {
    withStamps = await attachProcessStampsToMoments(stampSource);
  } catch {
    /* stamps optional; keep feed without process matrix */
  }
  let tagsByMoment = new Map<string, MomentTagPerson[]>();
  try {
    tagsByMoment = await listTagsForMoments(
      withZip.map((item) => item.repostOfTargetId || item.likedOfTargetId || realMomentId(item.id)),
    );
  } catch {
    /* unmigrated */
  }

  const { usersHaveTimeMachineMark } = await import("@/lib/billing/time-machine-mark");
  const authorIds = [
    ...new Set(
      withZip
        .map((item) => item.author?.userId)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const marks = await usersHaveTimeMachineMark(authorIds);

  return withZip.map((item, i) => {
    const sourceId = item.repostOfTargetId || item.likedOfTargetId || realMomentId(item.id);
    const authorId = item.author?.userId;
    return {
      ...item,
      author: {
        ...item.author,
        timeMachineMark: authorId ? marks.get(authorId) === true : item.author.timeMachineMark,
      },
      processStamps: withStamps[i]?.processStamps ?? item.processStamps ?? [],
      taggedPeople: tagsByMoment.get(sourceId) ?? item.taggedPeople,
    };
  });
}

type AuthorRow = {
  user_id: string;
  handle: string;
  display_name: string;
  avatar_url: string | null;
};

/** Resolve real moment id from synthetic repost:/like: feed ids. */
export function realMomentId(feedId: string): string {
  const repost = parseRepostFeedItemId(feedId);
  if (repost) return repost.targetId;
  if (feedId.startsWith("like:")) {
    const rest = feedId.slice("like:".length);
    const colon = rest.indexOf(":");
    if (colon > 0) return rest.slice(colon + 1);
  }
  return feedId;
}

async function attachEngagementCounts(items: ExploreFeedItem[]): Promise<ExploreFeedItem[]> {
  if (items.length === 0) return items;

  const targetIds = [...new Set(items.map((item) => realMomentId(item.id)))];
  const [countsMap, commentsMap] = await Promise.all([
    countEngagementForTargets(targetIds),
    countCommentsForMoments(targetIds),
  ]);

  const admin = createSupabaseServiceRoleClient();
  const projectIds = [...new Set(items.map((i) => i.projectId).filter(Boolean))] as string[];
  const forkByProject = new Map<string, number>();

  if (admin && projectIds.length > 0) {
    const { data, error } = await admin.from("projects").select("id, fork_count").in("id", projectIds);
    if (!error) {
      for (const row of data ?? []) {
        forkByProject.set(
          String(row.id),
          typeof row.fork_count === "number" ? row.fork_count : Number(row.fork_count ?? 0),
        );
      }
    }
  }

  return items.map((item) => {
    const targetId = realMomentId(item.id);
    const c = countsMap.get(targetId) ?? { likes: 0, saves: 0, reposts: 0, forks: 0 };
    const forks = item.projectId ? forkByProject.get(item.projectId) ?? c.forks : c.forks;
    return {
      ...item,
      likes: c.likes,
      saves: c.saves,
      reposts: c.reposts,
      forks,
      comments: commentsMap.get(targetId) ?? 0,
    };
  });
}

/**
 * Cross-designer public feed.
 * Prefer recent public moments (so new posts appear immediately), then merge
 * public projects from those authors + recently active profiles.
 */
export async function listExploreFeedItems(
  limit = 64,
  opts?: { viewerUserId?: string | null; reshuffle?: boolean; scope?: "all" | "following" },
): Promise<ShapedExploreItem[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  try {
    const authorById = new Map<string, AuthorRow>();
    const fast = Boolean(opts?.reshuffle);
    const recentTake = fast
      ? Math.min(64, Math.max(limit * 2, 32))
      : Math.min(120, Math.max(limit * 3, 48));
    const authorCap = fast ? 18 : 40;

    let recentMoments: Array<{ user_id: unknown }> | null = null;
    {
      const first = await admin
        .from("esi_profile_moments")
        .select("user_id, created_at, process_updated_at, visibility, archived_at")
        .in("visibility", ["public", "followers", "friends"])
        .is("archived_at", null)
        .order("created_at", { ascending: false })
        .limit(recentTake);
      if (first.error && /archived_at/i.test(first.error.message)) {
        const fallback = await admin
          .from("esi_profile_moments")
          .select("user_id, created_at, process_updated_at, visibility")
          .in("visibility", ["public", "followers", "friends"])
          .order("created_at", { ascending: false })
          .limit(recentTake);
        if (fallback.error && !isMissingTable(fallback.error.message)) {
          console.error("[listExploreFeedItems] moments", fallback.error.message);
        }
        recentMoments = fallback.data;
      } else if (first.error && !isMissingTable(first.error.message)) {
        console.error("[listExploreFeedItems] moments", first.error.message);
      } else {
        recentMoments = first.data;
      }
    }

    // Authors who continued an older post (process_updated_at) should also surface,
    // even when that post's created_at has scrolled out of the recent window above.
    let recentProcessMoments: Array<{ user_id: unknown }> = [];
    try {
      const withArchive = await admin
        .from("esi_profile_moments")
        .select("user_id, process_updated_at, visibility, archived_at")
        .in("visibility", ["public", "followers", "friends"])
        .is("archived_at", null)
        .not("process_updated_at", "is", null)
        .order("process_updated_at", { ascending: false })
        .limit(recentTake);
      let data: Array<{ user_id: unknown }> | null = withArchive.data;
      let processMomentsError = withArchive.error;
      if (processMomentsError && /archived_at/i.test(processMomentsError.message)) {
        const fallback = await admin
          .from("esi_profile_moments")
          .select("user_id, process_updated_at, visibility")
          .in("visibility", ["public", "followers", "friends"])
          .not("process_updated_at", "is", null)
          .order("process_updated_at", { ascending: false })
          .limit(recentTake);
        data = fallback.data;
        processMomentsError = fallback.error;
      }
      if (processMomentsError) {
        if (!isMissingTable(processMomentsError.message)) {
          console.error("[listExploreFeedItems] process moments", processMomentsError.message);
        }
      } else {
        recentProcessMoments = data ?? [];
      }
    } catch {
      // process_updated_at may not be migrated yet
    }

    const momentUserIds = [
      ...new Set([
        ...(recentMoments ?? []).map((m) => String(m.user_id)),
        ...recentProcessMoments.map((m) => String(m.user_id)),
      ]),
    ].slice(0, authorCap);

    if (momentUserIds.length > 0) {
      const { data: momentAuthors, error: authorError } = await admin
        .from("esi_profiles")
        .select("user_id, handle, display_name, avatar_url")
        .in("user_id", momentUserIds)
        .eq("onboarding_complete", true);

      if (authorError && !isMissingTable(authorError.message)) {
        console.error("[listExploreFeedItems] authors", authorError.message);
      }
      for (const row of momentAuthors ?? []) {
        authorById.set(String(row.user_id), {
          user_id: String(row.user_id),
          handle: String(row.handle),
          display_name: String(row.display_name),
          avatar_url: row.avatar_url != null ? String(row.avatar_url) : null,
        });
      }
    }

    if (authorById.size < (fast ? 12 : 24)) {
      const { data: profiles, error } = await admin
        .from("esi_profiles")
        .select("user_id, handle, display_name, avatar_url")
        .eq("onboarding_complete", true)
        .order("updated_at", { ascending: false })
        .limit(fast ? 12 : 24);

      if (error) {
        if (isMissingTable(error.message)) return [];
        console.error("[listExploreFeedItems]", error.message);
      } else {
        for (const row of profiles ?? []) {
          const id = String(row.user_id);
          if (!authorById.has(id)) {
            authorById.set(id, {
              user_id: id,
              handle: String(row.handle),
              display_name: String(row.display_name),
              avatar_url: row.avatar_url != null ? String(row.avatar_url) : null,
            });
          }
        }
      }
    }

    const authors = [...authorById.values()];
    if (authors.length === 0) return [];

    const items: ExploreFeedItem[] = [];

    await Promise.all(
      authors.map(async (row) => {
        const userId = row.user_id;
        const author = {
          handle: row.handle,
          displayName: row.display_name,
          avatarUrl: row.avatar_url ?? undefined,
          userId,
        };

        const momentsRaw = await listPublicMomentsForUser(userId);
        const projects = fast ? [] : await listPublicProjectsForUser(userId);

        let viewerFollowing = false;
        let viewerIsFriend = false;
        if (opts?.viewerUserId) {
          if (opts.viewerUserId === userId) {
            viewerFollowing = true;
            viewerIsFriend = true;
          } else {
            try {
              const state = await getViewerEdgeState(opts.viewerUserId, userId);
              viewerFollowing = state.following;
              viewerIsFriend = state.stance === "friend";
            } catch {
              /* social table missing */
            }
          }
        }

        const moments = filterMomentsForViewer(momentsRaw, {
          ownerUserId: userId,
          viewerUserId: opts?.viewerUserId ?? null,
          viewerFollowing,
          viewerIsFriend,
        });

        const feed = buildPublicPortfolioFeed(moments, projects);
        for (const moment of feed) {
          items.push({
            ...moment,
            author,
            createdAt: momentFeedAt(moment),
            processContinued: momentProcessContinued(moment),
          });
        }
      }),
    );

    try {
      const reposts = await listRecentPublicReposts(Math.min(fast ? 16 : 40, limit));
      for (const r of reposts) {
        const kind = (["media", "project", "live", "behind"] as MomentKind[]).includes(
          r.moment.kind as MomentKind,
        )
          ? (r.moment.kind as MomentKind)
          : "media";
        const mediaKind =
          r.moment.mediaKind === "video" ? ("video" as MomentMediaKind) : ("photo" as MomentMediaKind);

        let originalAuthor: ExploreFeedAuthor | undefined;
        const ownerCached = authorById.get(r.moment.userId);
        if (ownerCached?.handle) {
          originalAuthor = {
            userId: r.moment.userId,
            handle: ownerCached.handle,
            displayName: ownerCached.display_name,
            avatarUrl: ownerCached.avatar_url ?? undefined,
          };
        } else {
          const { data: ownerRow } = await admin
            .from("esi_profiles")
            .select("user_id, handle, display_name, avatar_url, onboarding_complete")
            .eq("user_id", r.moment.userId)
            .maybeSingle();
          if (ownerRow?.onboarding_complete && ownerRow.handle) {
            originalAuthor = {
              userId: r.moment.userId,
              handle: String(ownerRow.handle),
              displayName: String(ownerRow.display_name ?? ownerRow.handle),
              avatarUrl: ownerRow.avatar_url != null ? String(ownerRow.avatar_url) : undefined,
            };
            authorById.set(r.moment.userId, {
              user_id: r.moment.userId,
              handle: originalAuthor.handle,
              display_name: originalAuthor.displayName,
              avatar_url: originalAuthor.avatarUrl ?? null,
            });
          }
        }
        if (!originalAuthor) continue;

        items.push({
          id: repostFeedItemId(r.userId, r.targetId),
          kind,
          visibility: "public",
          caption: r.moment.caption,
          createdAt: r.createdAt,
          mediaUrl: r.moment.mediaUrl,
          mediaKind: r.moment.mediaUrl ? mediaKind : undefined,
          projectId: r.moment.projectId,
          author: originalAuthor,
          repostedBy: {
            userId: r.userId,
            handle: r.handle,
            displayName: r.displayName,
            avatarUrl: r.avatarUrl,
          },
          repostOfTargetId: r.targetId,
          originalAuthorHandle: originalAuthor.handle,
        });
        if (!authorById.has(r.userId)) {
          authorById.set(r.userId, {
            user_id: r.userId,
            handle: r.handle,
            display_name: r.displayName,
            avatar_url: r.avatarUrl ?? null,
          });
        }
      }
    } catch (err) {
      console.error("[listExploreFeedItems] reposts", err instanceof Error ? err.message : err);
    }

    if (opts?.viewerUserId && !fast) {
      try {
        const followingLikes = await listRecentLikesFromFollowing(
          opts.viewerUserId,
          Math.min(40, limit),
        );
        for (const l of followingLikes) {
          const kind = (["media", "project", "live", "behind"] as MomentKind[]).includes(
            l.moment.kind as MomentKind,
          )
            ? (l.moment.kind as MomentKind)
            : "media";
          const mediaKind =
            l.moment.mediaKind === "video" ? ("video" as MomentMediaKind) : ("photo" as MomentMediaKind);

          let originalAuthor: ExploreFeedAuthor | undefined;
          const ownerCached = authorById.get(l.moment.userId);
          if (ownerCached?.handle) {
            originalAuthor = {
              userId: l.moment.userId,
              handle: ownerCached.handle,
              displayName: ownerCached.display_name,
              avatarUrl: ownerCached.avatar_url ?? undefined,
            };
          } else {
            const { data: ownerRow } = await admin
              .from("esi_profiles")
              .select("user_id, handle, display_name, avatar_url, onboarding_complete")
              .eq("user_id", l.moment.userId)
              .maybeSingle();
            if (ownerRow?.onboarding_complete && ownerRow.handle) {
              originalAuthor = {
                userId: l.moment.userId,
                handle: String(ownerRow.handle),
                displayName: String(ownerRow.display_name ?? ownerRow.handle),
                avatarUrl: ownerRow.avatar_url != null ? String(ownerRow.avatar_url) : undefined,
              };
              authorById.set(l.moment.userId, {
                user_id: l.moment.userId,
                handle: originalAuthor.handle,
                display_name: originalAuthor.displayName,
                avatar_url: originalAuthor.avatarUrl ?? null,
              });
            }
          }
          if (!originalAuthor) continue;

          items.push({
            id: likeFeedItemId(l.userId, l.targetId),
            kind,
            visibility: "public",
            caption: l.moment.caption,
            createdAt: l.createdAt,
            mediaUrl: l.moment.mediaUrl,
            mediaKind: l.moment.mediaUrl ? mediaKind : undefined,
            projectId: l.moment.projectId,
            author: originalAuthor,
            likedBy: {
              userId: l.userId,
              handle: l.handle,
              displayName: l.displayName,
              avatarUrl: l.avatarUrl,
            },
            likedOfTargetId: l.targetId,
            originalAuthorHandle: originalAuthor.handle,
          });
          if (!authorById.has(l.userId)) {
            authorById.set(l.userId, {
              user_id: l.userId,
              handle: l.handle,
              display_name: l.displayName,
              avatar_url: l.avatarUrl ?? null,
            });
          }
        }
      } catch (err) {
        console.error("[listExploreFeedItems] following likes", err instanceof Error ? err.message : err);
      }
    }

    const mergedAuthors = [...authorById.values()];

    const sorted = items
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, Math.max(limit * 2, limit));

    const withCounts = await attachEngagementCounts(sorted);

    const nowMs = Date.now();
    const scopeFollowing = opts?.scope === "following";
    const pool =
      scopeFollowing
        ? withCounts
        : withCounts.filter((item) => passesForYouHardExpiry(feedSurfaceIso(item), nowMs));

    const viewerUserId = opts?.viewerUserId ?? null;
    if (!viewerUserId) {
      return diversifyExploreFeed(
        rankExploreFeedItems(pool, null, nowMs, { reshuffle: opts?.reshuffle }),
      )
        .slice(0, limit)
        .map((item) => ({
          ...item,
          viewerRelation: "none" as const,
          viewerFollowing: false,
          feedLens: null,
        }));
    }

    const authorStates = await buildViewerAuthorStates({
      viewerUserId,
      authors: mergedAuthors.map((a) => ({ userId: a.user_id, handle: a.handle })),
    });
    const relations = new Map(
      [...authorStates.entries()].map(([handle, state]) => [handle, state.relation]),
    );
    const followingByHandle = new Map(
      [...authorStates.entries()].map(([handle, state]) => [handle, state.following]),
    );

    let taste: {
      affinityByHandle: Map<string, number>;
      lessAuthorIds: Set<string>;
      seenMomentIds?: Set<string>;
    } | null = null;
    if (!scopeFollowing) {
      try {
        const { listRecentlySeenMomentIds } = await import("@/lib/db/moment-impressions");
        const [affinityByHandle, lessAuthorIds, seenMomentIds] = await Promise.all([
          buildViewerAuthorAffinityByHandle(viewerUserId),
          listLessLikeThisAuthorIds(viewerUserId),
          listRecentlySeenMomentIds(viewerUserId),
        ]);
        taste = { affinityByHandle, lessAuthorIds, seenMomentIds };
      } catch {
        /* taste tables may be unmigrated */
      }
    }

    const shaped = shapeExploreFeedForViewer(pool, relations, followingByHandle, {
      reshuffle: opts?.reshuffle && !scopeFollowing,
      taste,
      viewerUserId,
      mode: scopeFollowing ? "following" : "for_you",
    }).slice(0, Math.max(limit * 2, limit));

    let result = shaped;
    if (opts?.scope === "following" && viewerUserId) {
      const following = await listFollowingUsers(viewerUserId, 200);
      const allowed = new Set(following.map((f) => f.handle.toLowerCase()));
      result = shaped
        .filter((item) => {
          const h = item.author.handle.toLowerCase();
          return allowed.has(h);
        })
        .slice(0, limit);
    } else if (opts?.scope === "following" && !viewerUserId) {
      result = [];
    } else {
      result = shaped.slice(0, limit);
    }

    try {
      const { listAcceptedCollabMomentIdsForUser } = await import("@/lib/db/moment-collab-invites");
      const accepted = await listAcceptedCollabMomentIdsForUser(viewerUserId);
      if (accepted.size > 0) {
        result = result.map((item) =>
          accepted.has(item.id) ||
          (item.repostOfTargetId && accepted.has(item.repostOfTargetId))
            ? { ...item, canAddProcess: true }
            : item,
        );
      }
    } catch {
      /* collab table may be unmigrated */
    }

    return enrichExploreItems(result, viewerUserId);
  } catch (err) {
    console.error("[listExploreFeedItems]", err instanceof Error ? err.message : err);
    return [];
  }
}
