import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

function missing(message: string): boolean {
  return /esi_ii1_line_loves|esi_ii1_line_omg|esi_ii1_line_reposts|esi_ii1_line_saves|does not exist|relation/i.test(
    message,
  );
}

export type LineEngagementCounts = {
  loves: number;
  omg: number;
  reposts: number;
  views: number;
  saves: number;
  lovedByMe: boolean;
  omgByMe: boolean;
  repostedByMe: boolean;
  savedByMe: boolean;
};

export async function recordLineViewSafe(lineId: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  const { data } = await admin.from("esi_ii1_lines").select("view_count").eq("id", lineId).maybeSingle();
  if (!data) return;
  const next = Number(data.view_count ?? 0) + 1;
  await admin.from("esi_ii1_lines").update({ view_count: next }).eq("id", lineId);
}

export async function getLineEngagementForViewer(
  lineIds: string[],
  viewerUserId: string | null,
): Promise<Map<string, LineEngagementCounts>> {
  const out = new Map<string, LineEngagementCounts>();
  if (lineIds.length === 0) return out;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    for (const id of lineIds) {
      out.set(id, {
        loves: 0,
        omg: 0,
        reposts: 0,
        views: 0,
        saves: 0,
        lovedByMe: false,
        omgByMe: false,
        repostedByMe: false,
        savedByMe: false,
      });
    }
    return out;
  }

  const [linesRes, lovesRes, omgRes, repostsRes, savesRes] = await Promise.all([
    admin.from("esi_ii1_lines").select("id, view_count").in("id", lineIds),
    admin.from("esi_ii1_line_loves").select("line_id, user_id").in("line_id", lineIds),
    admin.from("esi_ii1_line_omg").select("line_id, user_id").in("line_id", lineIds),
    admin.from("esi_ii1_line_reposts").select("line_id, user_id").in("line_id", lineIds),
    admin.from("esi_ii1_line_saves").select("line_id, user_id").in("line_id", lineIds),
  ]);

  if (
    lovesRes.error &&
    missing(lovesRes.error.message) &&
    omgRes.error &&
    missing(omgRes.error.message)
  ) {
    for (const id of lineIds) {
      out.set(id, {
        loves: 0,
        omg: 0,
        reposts: 0,
        views: Number(linesRes.data?.find((r) => String(r.id) === id)?.view_count ?? 0),
        saves: 0,
        lovedByMe: false,
        omgByMe: false,
        repostedByMe: false,
        savedByMe: false,
      });
    }
    return out;
  }

  const views = new Map(
    (linesRes.data ?? []).map((r) => [String(r.id), Number(r.view_count ?? 0)]),
  );

  const loveCounts = new Map<string, number>();
  const omgCounts = new Map<string, number>();
  const repostCounts = new Map<string, number>();
  const saveCounts = new Map<string, number>();
  const lovedByMe = new Set<string>();
  const omgByMe = new Set<string>();
  const repostedByMe = new Set<string>();
  const savedByMe = new Set<string>();

  // Count each table independently so a missing loves table does not hide OMG (and vice versa).
  if (!(lovesRes.error && missing(lovesRes.error.message))) {
    for (const row of lovesRes.data ?? []) {
      const lid = String(row.line_id);
      loveCounts.set(lid, (loveCounts.get(lid) ?? 0) + 1);
      if (viewerUserId && String(row.user_id) === viewerUserId) lovedByMe.add(lid);
    }
  }
  if (!(omgRes.error && missing(omgRes.error.message))) {
    for (const row of omgRes.data ?? []) {
      const lid = String(row.line_id);
      omgCounts.set(lid, (omgCounts.get(lid) ?? 0) + 1);
      if (viewerUserId && String(row.user_id) === viewerUserId) omgByMe.add(lid);
    }
  }
  if (!(repostsRes.error && missing(repostsRes.error.message))) {
    for (const row of repostsRes.data ?? []) {
      const lid = String(row.line_id);
      repostCounts.set(lid, (repostCounts.get(lid) ?? 0) + 1);
      if (viewerUserId && String(row.user_id) === viewerUserId) repostedByMe.add(lid);
    }
  }
  if (!(savesRes.error && missing(savesRes.error.message))) {
    for (const row of savesRes.data ?? []) {
      const lid = String(row.line_id);
      saveCounts.set(lid, (saveCounts.get(lid) ?? 0) + 1);
      if (viewerUserId && String(row.user_id) === viewerUserId) savedByMe.add(lid);
    }
  }

  for (const id of lineIds) {
    out.set(id, {
      loves: loveCounts.get(id) ?? 0,
      omg: omgCounts.get(id) ?? 0,
      reposts: repostCounts.get(id) ?? 0,
      views: views.get(id) ?? 0,
      saves: saveCounts.get(id) ?? 0,
      lovedByMe: lovedByMe.has(id),
      omgByMe: omgByMe.has(id),
      repostedByMe: repostedByMe.has(id),
      savedByMe: savedByMe.has(id),
    });
  }
  return out;
}

async function toggleEdge(
  table:
    | "esi_ii1_line_loves"
    | "esi_ii1_line_omg"
    | "esi_ii1_line_reposts"
    | "esi_ii1_line_saves",
  lineId: string,
  userId: string,
  on: boolean,
): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  if (!on) {
    const { error } = await admin.from(table).delete().eq("line_id", lineId).eq("user_id", userId);
    if (error && !missing(error.message)) throw new Error(error.message);
    return;
  }
  const { error } = await admin.from(table).upsert(
    { line_id: lineId, user_id: userId },
    { onConflict: "line_id,user_id" },
  );
  if (error && !missing(error.message)) throw new Error(error.message);
}

export async function setLineLove(lineId: string, userId: string, on: boolean): Promise<void> {
  await toggleEdge("esi_ii1_line_loves", lineId, userId, on);
}

export async function setLineOmg(lineId: string, userId: string, on: boolean): Promise<void> {
  await toggleEdge("esi_ii1_line_omg", lineId, userId, on);
}

export async function setLineRepost(lineId: string, userId: string, on: boolean): Promise<void> {
  await toggleEdge("esi_ii1_line_reposts", lineId, userId, on);
}

/** Line ids the user has reposted (newest first). */
export async function listRepostedLineIdsForUser(
  userId: string,
  limit = 40,
): Promise<string[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const cap = Math.min(80, Math.max(1, limit));
  const { data, error } = await admin
    .from("esi_ii1_line_reposts")
    .select("line_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(cap);
  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }
  return [...new Set((data ?? []).map((r) => String(r.line_id)).filter(Boolean))];
}

export async function setLineSave(lineId: string, userId: string, on: boolean): Promise<void> {
  await toggleEdge("esi_ii1_line_saves", lineId, userId, on);
}
