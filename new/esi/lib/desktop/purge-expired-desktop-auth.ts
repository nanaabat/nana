import type { SupabaseClient } from "@supabase/supabase-js";

export type PurgeDesktopAuthResult = {
  markedExpired: number;
  deleted: number;
};

/**
 * Clear tokens on expired handoff rows, then delete old rows.
 * Service-role only. Safe to run on a schedule.
 */
export async function purgeExpiredDesktopAuthRequests(
  admin: SupabaseClient,
  now: Date = new Date(),
): Promise<PurgeDesktopAuthResult> {
  const nowIso = now.toISOString();
  // Keep exchanged rows briefly for audit, then drop; wipe tokens on anything past TTL.
  const deleteBefore = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

  const { data: expiredRows, error: selectError } = await admin
    .from("desktop_auth_requests")
    .select("id")
    .lt("expires_at", nowIso)
    .in("status", ["pending", "authenticated"])
    .limit(500);

  if (selectError) {
    throw new Error(selectError.message);
  }

  const expiredIds = (expiredRows ?? []).map((r: { id: string }) => r.id);
  let markedExpired = 0;
  if (expiredIds.length > 0) {
    const { data: updated, error: updateError } = await admin
      .from("desktop_auth_requests")
      .update({
        status: "expired",
        supabase_access_token: null,
        supabase_refresh_token: null,
      })
      .in("id", expiredIds)
      .select("id");
    if (updateError) throw new Error(updateError.message);
    markedExpired = updated?.length ?? 0;
  }

  const { data: deletedRows, error: deleteError } = await admin
    .from("desktop_auth_requests")
    .delete()
    .lt("expires_at", deleteBefore)
    .in("status", ["expired", "exchanged", "pending"])
    .select("id");

  if (deleteError) throw new Error(deleteError.message);

  return {
    markedExpired,
    deleted: deletedRows?.length ?? 0,
  };
}
