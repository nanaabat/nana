import { buildPublicPortfolioFeed } from "@/lib/portfolio/build-public-feed";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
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
import { buildViewerAuthorStates, getEdgesFromUser, getViewerEdgeState } from "@/lib/db/social-edges";
import {
  canViewerSeeRepost,
  likeFeedItemId,
  parseRepostFeedItemId,
  repostFeedItemId,
} from "@/lib/social/repost-rules";
import { diversifyExploreFeed } from "@/lib/social/explore-feed-diversity";
import { rankExploreFeedItems } from "@/lib/social/explore-feed-rank";
import { shapeExploreFeedForViewer, type ShapedExploreItem } from "@/lib/social/relationship-feed";
import type { MomentKind, MomentMediaKind } from "@/types/profile";

function isMissingTable(message: string): boolean {
  return /esi_profiles|esi_profile_moments|relation|does not exist/i.test(message);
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
  opts?: { viewerUserId?: string | null; reshuffle?: boolean },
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

    const { data: recentMoments, error: momentsError } = await admin
      .from("esi_profile_moments")
      .select("user_id, created_at, process_updated_at, visibility")
      .in("visibility", ["public", "followers", "friends"])
      .order("created_at", { ascending: false })
      .limit(recentTake);

    if (momentsError && !isMissingTable(momentsError.message)) {
      console.error("[listExploreFeedItems] moments", momentsError.message);
    }

    // Authors who continued an older post (process_updated_at) should also surface,
    // even when that post's created_at has scrolled out of the recent window above.
    let recentProcessMoments: Array<{ user_id: unknown }> = [];
    try {
      const { data, error: processMomentsError } = await admin
        .from("esi_profile_moments")
        .select("user_id, process_updated_at, visibility")
        .in("visibility", ["public", "followers", "friends"])
        .not("process_updated_at", "is", null)
        .order("process_updated_at", { ascending: false })
        .limit(recentTake);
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

    // Reshare rows are follower-gated: signed-out viewers never see them.
    // Visible to followers of the reposter and to the original author; never to the reposter.
    if (opts?.viewerUserId) {
      try {
        const viewerUserId = opts.viewerUserId;
        const reposts = await listRecentPublicReposts(Math.min(fast ? 16 : 40, limit));
        const reposterIds = [...new Set(reposts.map((r) => r.userId))];
        const followEdges =
          reposterIds.length > 0 ? await getEdgesFromUser(viewerUserId, reposterIds) : [];
        const followingReposters = new Set(
          followEdges
            .filter((e) => e.edge_type === "following")
            .map((e) => e.to_user_id),
        );

        const originalAuthorIds = [
          ...new Set(reposts.map((r) => r.moment.userId).filter((id) => !authorById.has(id))),
        ];
        if (originalAuthorIds.length > 0) {
          const { data: originalAuthors } = await admin
            .from("esi_profiles")
            .select("user_id, handle, display_name, avatar_url")
            .in("user_id", originalAuthorIds);
          for (const row of originalAuthors ?? []) {
            authorById.set(String(row.user_id), {
              user_id: String(row.user_id),
              handle: String(row.handle),
              display_name: String(row.display_name),
              avatar_url: row.avatar_url != null ? String(row.avatar_url) : null,
            });
          }
        }

        for (const r of reposts) {
          const originalAuthorUserId = r.moment.userId;
          if (
            !canViewerSeeRepost({
              viewerUserId,
              reposterUserId: r.userId,
              originalAuthorUserId,
              viewerFollowsReposter: followingReposters.has(r.userId),
            })
          ) {
            continue;
          }

          const original =
            authorById.get(originalAuthorUserId) ??
            ({
              user_id: originalAuthorUserId,
              handle: "member",
              display_name: "Member",
              avatar_url: null,
            } satisfies AuthorRow);

          const kind = (["media", "project", "live", "behind"] as MomentKind[]).includes(
            r.moment.kind as MomentKind,
          )
            ? (r.moment.kind as MomentKind)
            : "media";
          const mediaKind =
            r.moment.mediaKind === "video"
              ? ("video" as MomentMediaKind)
              : ("photo" as MomentMediaKind);
          items.push({
            id: repostFeedItemId(r.userId, r.targetId),
            kind,
            visibility: "public",
            caption: r.moment.caption,
            createdAt: r.createdAt,
            mediaUrl: r.moment.mediaUrl,
            mediaKind: r.moment.mediaUrl ? mediaKind : undefined,
            projectId: r.moment.projectId,
            author: {
              handle: original.handle,
              displayName: original.display_name,
              avatarUrl: original.avatar_url ?? undefined,
            },
            repostOfTargetId: r.targetId,
            originalAuthorHandle: original.handle,
            repostedByHandle: r.handle,
          });
          if (!authorById.has(originalAuthorUserId)) {
            authorById.set(originalAuthorUserId, original);
          }
        }
      } catch (err) {
        console.error("[listExploreFeedItems] reposts", err instanceof Error ? err.message : err);
      }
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

          let originalAuthorHandle: string | undefined;
          const ownerProfile = authorById.get(l.moment.userId);
          if (ownerProfile) {
            originalAuthorHandle = ownerProfile.handle;
          } else {
            const { data: ownerRow } = await admin
              .from("esi_profiles")
              .select("handle")
              .eq("user_id", l.moment.userId)
              .maybeSingle();
            if (ownerRow?.handle) originalAuthorHandle = String(ownerRow.handle);
          }

          items.push({
            id: likeFeedItemId(l.userId, l.targetId),
            kind,
            visibility: "public",
            caption: l.moment.caption,
            createdAt: l.createdAt,
            mediaUrl: l.moment.mediaUrl,
            mediaKind: l.moment.mediaUrl ? mediaKind : undefined,
            projectId: l.moment.projectId,
            author: {
              handle: l.handle,
              displayName: l.displayName,
              avatarUrl: l.avatarUrl,
            },
            likedOfTargetId: l.targetId,
            originalAuthorHandle,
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

    const viewerUserId = opts?.viewerUserId ?? null;
    if (!viewerUserId) {
      return diversifyExploreFeed(
        rankExploreFeedItems(withCounts, null, Date.now(), { reshuffle: opts?.reshuffle }),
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

    const shaped = shapeExploreFeedForViewer(withCounts, relations, followingByHandle, {
      reshuffle: opts?.reshuffle,
    }).slice(0, limit);

    try {
      const { listAcceptedCollabMomentIdsForUser } = await import("@/lib/db/moment-collab-invites");
      const accepted = await listAcceptedCollabMomentIdsForUser(viewerUserId);
      if (accepted.size > 0) {
        return shaped.map((item) =>
          accepted.has(item.id) ||
          (item.repostOfTargetId && accepted.has(item.repostOfTargetId))
            ? { ...item, canAddProcess: true }
            : item,
        );
      }
    } catch {
      /* collab table may be unmigrated */
    }

    return shaped;
  } catch (err) {
    console.error("[listExploreFeedItems]", err instanceof Error ? err.message : err);
    return [];
  }
}
