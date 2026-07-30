import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { assertCanRepost, MAX_SELF_REPOSTS } from "@/lib/social/repost-rules";

function missing(message: string): boolean {
  return /esi_profile_reposts|esi_profile_moments|does not exist|relation/i.test(message);
}

/** Active reshare edges where the viewer owns the target moment. */
export async function countSelfReposts(userId: string): Promise<number> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return 0;

  const { data: edges, error } = await admin
    .from("esi_profile_reposts")
    .select("target_id")
    .eq("user_id", userId);
  if (error) {
    if (missing(error.message)) return 0;
    throw new Error(error.message);
  }
  if (!edges?.length) return 0;

  const targetIds = [...new Set(edges.map((r) => String(r.target_id)))];
  const { data: moments, error: momentError } = await admin
    .from("esi_profile_moments")
    .select("id")
    .eq("user_id", userId)
    .in("id", targetIds);
  if (momentError) {
    if (missing(momentError.message)) return 0;
    throw new Error(momentError.message);
  }
  return (moments ?? []).length;
}

export type PublicMomentTarget = {
  id: string;
  userId: string;
  visibility: string;
  caption: string;
  createdAt: string;
  mediaUrl?: string;
  mediaKind?: string;
  kind: string;
  projectId?: string;
};

export async function getMomentTarget(targetId: string): Promise<PublicMomentTarget | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("esi_profile_moments")
    .select("id, user_id, visibility, caption, created_at, media_url, media_kind, kind, project_id")
    .eq("id", targetId)
    .maybeSingle();
  if (error) {
    if (missing(error.message)) return null;
    throw new Error(error.message);
  }
  if (!data) return null;
  return {
    id: String(data.id),
    userId: String(data.user_id),
    visibility: String(data.visibility),
    caption: String(data.caption ?? ""),
    createdAt: String(data.created_at),
    mediaUrl: data.media_url != null ? String(data.media_url) : undefined,
    mediaKind: data.media_kind != null ? String(data.media_kind) : undefined,
    kind: String(data.kind ?? "media"),
    projectId: data.project_id != null ? String(data.project_id) : undefined,
  };
}

export async function listRepostedIds(userId: string): Promise<string[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("esi_profile_reposts")
    .select("target_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }
  return (data ?? []).map((r) => String(r.target_id));
}

export async function setRepost(
  userId: string,
  targetId: string,
  on: boolean,
): Promise<{ on: boolean }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  if (!on) {
    const { error } = await admin
      .from("esi_profile_reposts")
      .delete()
      .eq("user_id", userId)
      .eq("target_id", targetId);
    if (error && !missing(error.message)) throw new Error(error.message);
    return { on: false };
  }

  const { data: existing } = await admin
    .from("esi_profile_reposts")
    .select("target_id")
    .eq("user_id", userId)
    .eq("target_id", targetId)
    .maybeSingle();
  if (existing) {
    return { on: true };
  }

  const moment = await getMomentTarget(targetId);
  const isSelf = Boolean(moment && moment.userId === userId);
  const selfRepostCount = isSelf ? await countSelfReposts(userId) : 0;
  const decision = assertCanRepost({
    viewerUserId: userId,
    moment: moment
      ? { id: moment.id, userId: moment.userId, visibility: moment.visibility }
      : null,
    selfRepostCount,
  });
  if (!decision.ok) {
    const msg =
      decision.code === "self_repost_limit"
        ? `You can repost up to ${MAX_SELF_REPOSTS} of your own posts for now`
        : decision.code === "not_public"
          ? "Only public posts can be reposted"
          : "Post not found";
    throw new Error(msg);
  }

  const { error } = await admin.from("esi_profile_reposts").upsert(
    { user_id: userId, target_id: targetId },
    { onConflict: "user_id,target_id" },
  );
  if (error && !missing(error.message)) throw new Error(error.message);
  return { on: true };
}

export type RecentRepostRow = {
  userId: string;
  targetId: string;
  createdAt: string;
  handle: string;
  displayName: string;
  avatarUrl?: string;
  moment: PublicMomentTarget;
};

/** Recent public reposts for explore feed merge. */
export async function listRecentPublicReposts(limit = 40): Promise<RecentRepostRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data: edges, error } = await admin
    .from("esi_profile_reposts")
    .select("user_id, target_id, created_at")
    .order("created_at", { ascending: false })
    .limit(Math.min(120, Math.max(limit * 2, 24)));

  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }

  const out: RecentRepostRow[] = [];
  for (const edge of edges ?? []) {
    const moment = await getMomentTarget(String(edge.target_id));
    if (!moment || moment.visibility !== "public") continue;

    const { data: profile } = await admin
      .from("esi_profiles")
      .select("handle, display_name, avatar_url, onboarding_complete")
      .eq("user_id", edge.user_id)
      .maybeSingle();
    if (!profile?.onboarding_complete || !profile.handle) continue;

    out.push({
      userId: String(edge.user_id),
      targetId: String(edge.target_id),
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
