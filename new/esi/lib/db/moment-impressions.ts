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
