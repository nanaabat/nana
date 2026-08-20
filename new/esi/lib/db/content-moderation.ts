import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

function missing(message: string): boolean {
  return /esi_user_blocks|esi_content_reports|does not exist|relation/i.test(message);
}

export async function blockUser(input: {
  blockerUserId: string;
  blockedUserId: string;
}): Promise<void> {
  if (input.blockerUserId === input.blockedUserId) throw new Error("Cannot block yourself");
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { error } = await admin.from("esi_user_blocks").upsert(
    {
      blocker_user_id: input.blockerUserId,
      blocked_user_id: input.blockedUserId,
    },
    { onConflict: "blocker_user_id,blocked_user_id" },
  );
  if (error && !missing(error.message)) throw new Error(error.message);
}

export async function unblockUser(input: {
  blockerUserId: string;
  blockedUserId: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const { error } = await admin
    .from("esi_user_blocks")
    .delete()
    .eq("blocker_user_id", input.blockerUserId)
    .eq("blocked_user_id", input.blockedUserId);
  if (error && !missing(error.message)) throw new Error(error.message);
}

export async function listBlockedUserIds(viewerUserId: string): Promise<Set<string>> {
  const out = new Set<string>();
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;
  const { data, error } = await admin
    .from("esi_user_blocks")
    .select("blocked_user_id")
    .eq("blocker_user_id", viewerUserId)
    .limit(500);
  if (error) {
    if (!missing(error.message)) console.error("[blocks]", error.message);
    return out;
  }
  for (const row of data ?? []) out.add(String(row.blocked_user_id));
  return out;
}

export async function recordContentReport(input: {
  reporterUserId: string;
  targetKind: "moment" | "profile" | "comment";
  targetId: string;
  reason: "spam" | "harassment" | "ip" | "other";
  note?: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const { error } = await admin.from("esi_content_reports").insert({
    reporter_user_id: input.reporterUserId,
    target_kind: input.targetKind,
    target_id: input.targetId,
    reason: input.reason,
    note: input.note?.trim().slice(0, 500) || null,
  });
  if (error && !missing(error.message)) throw new Error(error.message);
}
