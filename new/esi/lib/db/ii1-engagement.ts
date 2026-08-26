import { countCommentsForMoments } from "@/lib/db/ii1-comments";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getMomentTarget, type PublicMomentTarget } from "@/lib/db/ii1-reposts";
import { summarizeImpressionsForMoments } from "@/lib/db/moment-impressions";
import type { ProfileMoment } from "@/types/profile";

function missing(message: string): boolean {
  return /esi_profile_saves|esi_profile_likes|esi_profile_reposts|projects|does not exist|column|relation/i.test(message);
}

export type EngagementCounts = {
  likes: number;
  saves: number;
  reposts: number;
  forks: number;
};

export type ProfileEngagementReceived = {
  likesReceived: number;
  savesReceived: number;
  repostsReceived: number;
  forksReceived: number;
};

const EMPTY_COUNTS: EngagementCounts = { likes: 0, saves: 0, reposts: 0, forks: 0 };

export async function listSavedIds(userId: string): Promise<string[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("esi_profile_saves")
    .select("target_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }
  return (data ?? []).map((r) => String(r.target_id));
}

export async function setSaved(userId: string, targetId: string, saved: boolean): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  if (saved) {
    const { error } = await admin.from("esi_profile_saves").upsert(
      { user_id: userId, target_id: targetId },
      { onConflict: "user_id,target_id" },
    );
    if (error && !missing(error.message)) throw new Error(error.message);
    return;
  }
  const { error } = await admin
    .from("esi_profile_saves")
    .delete()
    .eq("user_id", userId)
    .eq("target_id", targetId);
  if (error && !missing(error.message)) throw new Error(error.message);
}

export async function listLikedIds(userId: string): Promise<string[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("esi_profile_likes")
    .select("target_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }
  return (data ?? []).map((r) => String(r.target_id));
}

export async function setLiked(userId: string, targetId: string, liked: boolean): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  if (liked) {
    const { error } = await admin.from("esi_profile_likes").upsert(
      { user_id: userId, target_id: targetId },
      { onConflict: "user_id,target_id" },
    );
    if (error && !missing(error.message)) throw new Error(error.message);
    return;
  }
  const { error } = await admin
    .from("esi_profile_likes")
    .delete()
    .eq("user_id", userId)
    .eq("target_id", targetId);
  if (error && !missing(error.message)) throw new Error(error.message);
}

function bump(map: Map<string, EngagementCounts>, targetId: string, field: keyof EngagementCounts): void {
  const cur = map.get(targetId) ?? { ...EMPTY_COUNTS };
  cur[field] += 1;
  map.set(targetId, cur);
}

export async function countEngagementForTargets(targetIds: string[]): Promise<Map<string, EngagementCounts>> {
  const unique = [...new Set(targetIds.map((id) => id.trim()).filter(Boolean))];
  const result = new Map<string, EngagementCounts>();
  for (const id of unique) result.set(id, { ...EMPTY_COUNTS });
  if (unique.length === 0) return result;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return result;

  const [likesRes, savesRes, repostsRes] = await Promise.all([
    admin.from("esi_profile_likes").select("target_id").in("target_id", unique),
    admin.from("esi_profile_saves").select("target_id").in("target_id", unique),
    admin.from("esi_profile_reposts").select("target_id").in("target_id", unique),
  ]);

  if (likesRes.error && !missing(likesRes.error.message)) {
    console.error("[countEngagementForTargets] likes", likesRes.error.message);
  } else {
    for (const row of likesRes.data ?? []) bump(result, String(row.target_id), "likes");
  }

  if (savesRes.error && !missing(savesRes.error.message)) {
    console.error("[countEngagementForTargets] saves", savesRes.error.message);
  } else {
    for (const row of savesRes.data ?? []) bump(result, String(row.target_id), "saves");
  }

  if (repostsRes.error && !missing(repostsRes.error.message)) {
    console.error("[countEngagementForTargets] reposts", repostsRes.error.message);
  } else {
    for (const row of repostsRes.data ?? []) bump(result, String(row.target_id), "reposts");
  }

  return result;
}

async function forkCountsForProjects(projectIds: string[]): Promise<Map<string, number>> {
  const unique = [...new Set(projectIds.filter(Boolean))];
  const out = new Map<string, number>();
  if (unique.length === 0) return out;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;

  const { data, error } = await admin
    .from("projects")
    .select("id, fork_count")
    .in("id", unique);
  if (error) {
    if (!missing(error.message)) console.error("[forkCountsForProjects]", error.message);
    return out;
  }
  for (const row of data ?? []) {
    out.set(String(row.id), typeof row.fork_count === "number" ? row.fork_count : Number(row.fork_count ?? 0));
  }
  return out;
}

export async function getProfileEngagementReceived(userId: string): Promise<ProfileEngagementReceived> {
  const empty: ProfileEngagementReceived = {
    likesReceived: 0,
    savesReceived: 0,
    repostsReceived: 0,
    forksReceived: 0,
  };

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return empty;

  const [{ data: moments, error: mErr }, { data: projects, error: pErr }] = await Promise.all([
    admin.from("esi_profile_moments").select("id, project_id").eq("user_id", userId),
    admin.from("projects").select("id, fork_count").eq("owner_id", userId),
  ]);

  if (mErr && !missing(mErr.message)) throw new Error(mErr.message);
  if (pErr && !missing(pErr.message)) throw new Error(pErr.message);

  const momentIds = (moments ?? []).map((m) => String(m.id));
  const counts = await countEngagementForTargets(momentIds);

  let likesReceived = 0;
  let savesReceived = 0;
  let repostsReceived = 0;
  for (const c of counts.values()) {
    likesReceived += c.likes;
    savesReceived += c.saves;
    repostsReceived += c.reposts;
  }

  let forksReceived = 0;
  for (const p of projects ?? []) {
    forksReceived += typeof p.fork_count === "number" ? p.fork_count : Number(p.fork_count ?? 0);
  }

  return { likesReceived, savesReceived, repostsReceived, forksReceived };
}

export async function enrichMomentsWithEngagement(moments: ProfileMoment[]): Promise<ProfileMoment[]> {
  if (moments.length === 0) return moments;

  const ids = moments.map((m) => m.id);
  const [counts, commentsMap, forkByProject, impressions] = await Promise.all([
    countEngagementForTargets(ids),
    countCommentsForMoments(ids),
    forkCountsForProjects(moments.map((m) => m.projectId).filter((id): id is string => Boolean(id))),
    summarizeImpressionsForMoments(ids),
  ]);

  let laneByMoment = new Map<
    string,
    Array<{
      typeIndex: number;
      userId: string;
      handle?: string;
      displayName?: string;
      avatarUrl?: string;
    }>
  >();
  let collabByMoment = new Map<
    string,
    Array<{ userId: string; handle?: string; displayName?: string; avatarUrl?: string }>
  >();
  try {
    const laneIds = moments.filter((m) => m.collabMode === "lane_triptych").map((m) => m.id);
    if (laneIds.length > 0) {
      const { listLaneAssignmentsForMoments } = await import("@/lib/db/moment-lane-collab");
      const lanes = await listLaneAssignmentsForMoments(laneIds);
      for (const [momentId, list] of lanes) {
        laneByMoment.set(
          momentId,
          list.map((l) => ({
            typeIndex: l.typeIndex,
            userId: l.userId,
            handle: l.handle,
            displayName: l.displayName,
            avatarUrl: l.avatarUrl,
          })),
        );
      }
    }
  } catch {
    /* unmigrated */
  }
  try {
    const { listAcceptedPostCollaboratorsForMoments } = await import(
      "@/lib/db/moment-collab-invites"
    );
    const raw = await listAcceptedPostCollaboratorsForMoments(ids);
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

  return moments.map((m) => {
    const c = counts.get(m.id) ?? EMPTY_COUNTS;
    const forks = m.projectId ? forkByProject.get(m.projectId) ?? 0 : 0;
    const views = impressions.get(m.id)?.views ?? 0;
    return {
      ...m,
      likes: c.likes,
      saves: c.saves,
      reposts: c.reposts,
      forks,
      comments: commentsMap.get(m.id) ?? 0,
      views,
      laneAssignments: m.laneAssignments ?? laneByMoment.get(m.id),
      collaborators: m.collaborators ?? collabByMoment.get(m.id),
    };
  });
}

export type FollowingLikeRow = {
  userId: string;
  targetId: string;
  createdAt: string;
  handle: string;
  displayName: string;
  avatarUrl?: string;
  moment: PublicMomentTarget;
};

export async function listRecentLikesFromFollowing(
  viewerUserId: string,
  limit = 40,
): Promise<FollowingLikeRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data: followingEdges, error: fErr } = await admin
    .from("esi_social_edges")
    .select("to_user_id")
    .eq("from_user_id", viewerUserId)
    .eq("edge_type", "following");

  if (fErr) {
    if (/esi_social_edges|does not exist|relation/i.test(fErr.message)) return [];
    throw new Error(fErr.message);
  }

  const followingIds = [...new Set((followingEdges ?? []).map((e) => String(e.to_user_id)))];
  if (followingIds.length === 0) return [];

  const { data: likes, error: lErr } = await admin
    .from("esi_profile_likes")
    .select("user_id, target_id, created_at")
    .in("user_id", followingIds)
    .order("created_at", { ascending: false })
    .limit(Math.min(120, Math.max(limit * 3, 24)));

  if (lErr) {
    if (missing(lErr.message)) return [];
    throw new Error(lErr.message);
  }

  const out: FollowingLikeRow[] = [];
  for (const edge of likes ?? []) {
    const targetId = String(edge.target_id);
    const moment = await getMomentTarget(targetId);
    if (!moment || moment.visibility !== "public") continue;

    const { data: profile } = await admin
      .from("esi_profiles")
      .select("handle, display_name, avatar_url, onboarding_complete")
      .eq("user_id", edge.user_id)
      .maybeSingle();
    if (!profile?.onboarding_complete || !profile.handle) continue;

    out.push({
      userId: String(edge.user_id),
      targetId,
      createdAt: String(edge.created_at),
      handle: String(profile.handle),
      displayName: String(profile.display_name),
      avatarUrl: profile.avatar_url != null ? String(profile.avatar_url) : undefined,
      moment,
    });
    if (out.length >= limit) break;
  }

  return out;
}