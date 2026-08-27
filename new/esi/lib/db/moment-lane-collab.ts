import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type LaneAssignment = {
  typeIndex: number;
  userId: string;
  handle?: string;
  displayName?: string;
  avatarUrl?: string;
  status: "pending" | "active" | "left";
};

function missing(message: string): boolean {
  return /esi_moment_lane_assignments|collab_mode|does not exist|relation/i.test(message);
}

export async function setMomentCollabMode(
  momentId: string,
  mode: "none" | "lane_triptych",
): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const { error } = await admin
    .from("esi_profile_moments")
    .update({ collab_mode: mode })
    .eq("id", momentId);
  if (error && !missing(error.message)) throw new Error(error.message);
}

export async function upsertLaneAssignment(input: {
  momentId: string;
  typeIndex: number;
  userId: string;
  invitedBy: string;
  status?: "pending" | "active";
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const { error } = await admin.from("esi_moment_lane_assignments").upsert(
    {
      moment_id: input.momentId,
      type_index: input.typeIndex,
      user_id: input.userId,
      invited_by: input.invitedBy,
      status: input.status ?? "active",
    },
    { onConflict: "moment_id,type_index" },
  );
  if (error && !missing(error.message)) throw new Error(error.message);
}

export async function listLaneAssignmentsForMoments(
  momentIds: string[],
): Promise<Map<string, LaneAssignment[]>> {
  const out = new Map<string, LaneAssignment[]>();
  if (momentIds.length === 0) return out;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;

  const { data, error } = await admin
    .from("esi_moment_lane_assignments")
    .select("moment_id, type_index, user_id, status")
    .in("moment_id", momentIds.slice(0, 100))
    .eq("status", "active")
    .order("type_index", { ascending: true });

  if (error) {
    if (!missing(error.message)) console.error("[lane collab]", error.message);
    return out;
  }

  const userIds = [...new Set((data ?? []).map((r) => String(r.user_id)))];
  const profiles = new Map<string, { handle: string; displayName: string; avatarUrl?: string }>();
  if (userIds.length > 0) {
    const { data: rows } = await admin
      .from("esi_profiles")
      .select("user_id, handle, display_name, avatar_url")
      .in("user_id", userIds);
    for (const p of rows ?? []) {
      profiles.set(String(p.user_id), {
        handle: String(p.handle),
        displayName: String(p.display_name ?? p.handle),
        avatarUrl: p.avatar_url != null ? String(p.avatar_url) : undefined,
      });
    }
  }

  for (const row of data ?? []) {
    const momentId = String(row.moment_id);
    const profile = profiles.get(String(row.user_id));
    const item: LaneAssignment = {
      typeIndex: Number(row.type_index),
      userId: String(row.user_id),
      status: row.status as LaneAssignment["status"],
      handle: profile?.handle,
      displayName: profile?.displayName,
      avatarUrl: profile?.avatarUrl,
    };
    const list = out.get(momentId) ?? [];
    list.push(item);
    out.set(momentId, list);
  }
  return out;
}

export async function assignedLaneForUser(
  momentId: string,
  userId: string,
): Promise<number | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("esi_moment_lane_assignments")
    .select("type_index")
    .eq("moment_id", momentId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (error || !data) return null;
  return Number(data.type_index);
}

/** Soft-leave a lane so the seat can be reassigned. */
export async function clearLaneAssignmentForUser(input: {
  momentId: string;
  userId: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  const { error } = await admin
    .from("esi_moment_lane_assignments")
    .update({ status: "left" })
    .eq("moment_id", input.momentId)
    .eq("user_id", input.userId)
    .eq("status", "active");
  if (error && !missing(error.message)) throw new Error(error.message);
}

export async function canUserAppendToLane(input: {
  momentId: string;
  userId: string;
  typeIndex: number;
}): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;

  const { data: moment, error: mErr } = await admin
    .from("esi_profile_moments")
    .select("id, user_id, collab_mode")
    .eq("id", input.momentId)
    .maybeSingle();
  if (mErr || !moment) return false;
  if (String(moment.user_id) === input.userId) return true;
  if (String(moment.collab_mode ?? "none") !== "lane_triptych") return false;

  const lane = await assignedLaneForUser(input.momentId, input.userId);
  return lane === input.typeIndex;
}
