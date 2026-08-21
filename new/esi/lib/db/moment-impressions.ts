import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

function missing(message: string): boolean {
  return /esi_moment_impressions|relation|does not exist/i.test(message);
}

export async function recordMomentImpression(input: {
  viewerUserId: string;
  momentId: string;
  dwellMs?: number;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;

  const dwell = Math.max(0, Math.min(600_000, Math.round(input.dwellMs ?? 0)));
  const { error } = await admin.from("esi_moment_impressions").insert({
    viewer_user_id: input.viewerUserId,
    moment_id: input.momentId,
    dwell_ms: dwell,
  });
  if (error && !missing(error.message)) {
    console.error("[impressions]", error.message);
  }
}

export async function summarizeImpressionsForMoments(
  momentIds: string[],
): Promise<Map<string, { views: number; dwellMs: number }>> {
  const out = new Map<string, { views: number; dwellMs: number }>();
  if (momentIds.length === 0) return out;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;

  const { data, error } = await admin
    .from("esi_moment_impressions")
    .select("moment_id, dwell_ms")
    .in("moment_id", momentIds.slice(0, 200));

  if (error) {
    if (!missing(error.message)) console.error("[impressions summarize]", error.message);
    return out;
  }

  for (const row of data ?? []) {
    const id = String(row.moment_id);
    const cur = out.get(id) ?? { views: 0, dwellMs: 0 };
    cur.views += 1;
    cur.dwellMs += Number(row.dwell_ms ?? 0);
    out.set(id, cur);
  }
  return out;
}

/**
 * Moments this viewer already lingered on (For You demotion).
 * Defaults: last 36h, at least ~1.2s dwell so a fast skip does not bury a card.
 */
export async function listRecentlySeenMomentIds(
  viewerUserId: string,
  opts?: { withinHours?: number; minDwellMs?: number; limit?: number },
): Promise<Set<string>> {
  const out = new Set<string>();
  const admin = createSupabaseServiceRoleClient();
  if (!admin || !viewerUserId) return out;

  const withinHours = Math.max(1, Math.min(168, opts?.withinHours ?? 36));
  const minDwellMs = Math.max(0, opts?.minDwellMs ?? 1200);
  const limit = Math.max(1, Math.min(400, opts?.limit ?? 200));
  const since = new Date(Date.now() - withinHours * 3_600_000).toISOString();

  const { data, error } = await admin
    .from("esi_moment_impressions")
    .select("moment_id, dwell_ms")
    .eq("viewer_user_id", viewerUserId)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    if (!missing(error.message)) console.error("[impressions seen]", error.message);
    return out;
  }

  for (const row of data ?? []) {
    if (Number(row.dwell_ms ?? 0) < minDwellMs) continue;
    const id = String(row.moment_id ?? "").trim();
    if (id) out.add(id);
  }
  return out;
}
