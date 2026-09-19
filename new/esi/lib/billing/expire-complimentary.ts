/**
 * Mark expired complimentary (no Stripe) subscriptions canceled.
 * Access already fails when period_end passes; this keeps status honest.
 * Skip seats whose beta program window is still open (Continue / heal will renew).
 */
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { ACTIVE_SUBSCRIPTION_STATUSES } from "@/types/billing";

export type ExpireComplimentarySummary = {
  scanned: number;
  expired: number;
  skipped_open_program: number;
  user_ids: string[];
};

export async function expireComplimentarySubscriptions(
  now: Date = new Date()
): Promise<ExpireComplimentarySummary> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return { scanned: 0, expired: 0, skipped_open_program: 0, user_ids: [] };
  }

  const nowIso = now.toISOString();
  const { data, error } = await admin
    .from("user_subscriptions")
    .select("user_id, status, stripe_subscription_id, current_period_end")
    .in("status", [...ACTIVE_SUBSCRIPTION_STATUSES])
    .is("stripe_subscription_id", null)
    .not("current_period_end", "is", null)
    .lt("current_period_end", nowIso)
    .limit(500);

  if (error || !data?.length) {
    if (error) console.error("[expire-complimentary]", error.message);
    return { scanned: 0, expired: 0, skipped_open_program: 0, user_ids: [] };
  }

  const userIds: string[] = [];
  let skippedOpenProgram = 0;

  for (const row of data) {
    const userId = String(row.user_id);

    // Protect accepted testers who still have an open program window.
    try {
      const { data: authUser } = await admin.auth.admin.getUserById(userId);
      const email = authUser?.user?.email?.trim().toLowerCase() ?? null;
      if (email) {
        const { data: program } = await admin
          .from("beta_code_requests")
          .select("id")
          .eq("email", email)
          .eq("status", "accepted")
          .is("discontinued_at", null)
          .gt("program_ends_at", nowIso)
          .limit(1)
          .maybeSingle();
        if (program?.id) {
          skippedOpenProgram += 1;
          continue;
        }
      }
    } catch (err) {
      console.warn("[expire-complimentary] program check failed", userId, err);
    }

    const { error: updErr } = await admin
      .from("user_subscriptions")
      .update({
        status: "canceled",
        canceled_at: nowIso,
        updated_at: nowIso,
      })
      .eq("user_id", userId)
      .is("stripe_subscription_id", null)
      .in("status", [...ACTIVE_SUBSCRIPTION_STATUSES]);
    if (updErr) {
      console.error("[expire-complimentary] update", userId, updErr.message);
      continue;
    }
    userIds.push(userId);
  }

  return {
    scanned: data.length,
    expired: userIds.length,
    skipped_open_program: skippedOpenProgram,
    user_ids: userIds,
  };
}
