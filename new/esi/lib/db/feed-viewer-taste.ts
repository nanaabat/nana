import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { ViewerAuthorAffinity } from "@/lib/social/feed-for-you";

const LOOKBACK_DAYS = 90;
const MAX_SIGNALS = 400;

function missing(message: string): boolean {
  return /esi_profile_likes|esi_profile_saves|esi_moment_impressions|esi_feed_viewer_signals|does not exist|relation/i.test(
    message,
  );
}

/**
 * Build per-author taste scores from what the viewer loved, saved, and dwelled on.
 * Used by For You ranking (Instagram/TikTok-style, not manual "hater" stances).
 */
export async function buildViewerAuthorAffinity(userId: string): Promise<ViewerAuthorAffinity> {
  const admin = createSupabaseServiceRoleClient();
  const out: ViewerAuthorAffinity = new Map();
  if (!admin) return out;

  const since = new Date(Date.now() - LOOKBACK_DAYS * 86_400_000).toISOString();

  const bump = (authorId: string, weight: number) => {
    if (!authorId) return;
    const cur = out.get(authorId) ?? 0;
    out.set(authorId, cur + weight);
  };

  const [{ data: likes }, { data: saves }, { data: impressions }] = await Promise.all([
    admin
      .from("esi_profile_likes")
      .select("target_id, created_at")
      .eq("user_id", userId)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(MAX_SIGNALS),
    admin
      .from("esi_profile_saves")
      .select("target_id, created_at")
      .eq("user_id", userId)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(MAX_SIGNALS),
    admin
      .from("esi_moment_impressions")
      .select("moment_id, dwell_ms, created_at")
      .eq("viewer_user_id", userId)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(MAX_SIGNALS),
  ]);

  const momentIds = new Set<string>();
  for (const row of likes ?? []) momentIds.add(String(row.target_id));
  for (const row of saves ?? []) momentIds.add(String(row.target_id));
  for (const row of impressions ?? []) momentIds.add(String(row.moment_id));

  if (momentIds.size === 0) return out;

  const { data: moments, error: mErr } = await admin
    .from("esi_profile_moments")
    .select("id, user_id")
    .in("id", [...momentIds].slice(0, 300));
  if (mErr && !missing(mErr.message)) {
    console.error("[feed taste] moments", mErr.message);
    return out;
  }

  const authorByMoment = new Map(
    (moments ?? []).map((m) => [String(m.id), String(m.user_id)] as const),
  );

  for (const row of likes ?? []) {
    const authorId = authorByMoment.get(String(row.target_id));
    if (authorId) bump(authorId, 0.35);
  }
  for (const row of saves ?? []) {
    const authorId = authorByMoment.get(String(row.target_id));
    if (authorId) bump(authorId, 0.5);
  }
  for (const row of impressions ?? []) {
    const authorId = authorByMoment.get(String(row.moment_id));
    if (!authorId) continue;
    const dwell = Number(row.dwell_ms ?? 0);
    if (dwell >= 8000) bump(authorId, 0.4);
    else if (dwell >= 2500) bump(authorId, 0.15);
  }

  return out;
}

/** Same taste scores keyed by public handle (For You ranking). */
export async function buildViewerAuthorAffinityByHandle(userId: string): Promise<Map<string, number>> {
  const byUser = await buildViewerAuthorAffinity(userId);
  const out = new Map<string, number>();
  if (byUser.size === 0) return out;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;

  const { data, error } = await admin
    .from("esi_profiles")
    .select("user_id, handle")
    .in("user_id", [...byUser.keys()].slice(0, 200));
  if (error) {
    if (!missing(error.message)) console.error("[feed taste] handles", error.message);
    return out;
  }
  for (const row of data ?? []) {
    const score = byUser.get(String(row.user_id));
    if (score != null) out.set(String(row.handle).toLowerCase(), score);
  }
  return out;
}

/** Authors the viewer marked "less like this" (explicit feed signal, not stance). */
export async function listLessLikeThisAuthorIds(userId: string): Promise<Set<string>> {
  const out = new Set<string>();
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;

  const { data, error } = await admin
    .from("esi_feed_viewer_signals")
    .select("author_user_id")
    .eq("viewer_user_id", userId)
    .eq("signal", "less")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    if (!missing(error.message)) console.error("[feed signals] less", error.message);
    return out;
  }
  for (const row of data ?? []) out.add(String(row.author_user_id));
  return out;
}

export async function recordFeedViewerSignal(input: {
  viewerUserId: string;
  momentId: string;
  authorUserId: string;
  signal: "more" | "less";
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { error } = await admin.from("esi_feed_viewer_signals").insert({
    viewer_user_id: input.viewerUserId,
    moment_id: input.momentId,
    author_user_id: input.authorUserId,
    signal: input.signal,
  });
  if (error && !missing(error.message)) throw new Error(error.message);
}
