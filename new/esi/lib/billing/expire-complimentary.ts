/**
 * Mark expired complimentary (no Stripe) subscriptions canceled.
 * Access already fails when period_end passes; this keeps status honest.
 */
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { ACTIVE_SUBSCRIPTION_STATUSES } from "@/types/billing";

export type ExpireComplimentarySummary = {
  scanned: number;
  expired: number;
  user_ids: string[];
};

export async function expireComplimentarySubscriptions(
  now: Date = new Date()
): Promise<ExpireComplimentarySummary> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return { scanned: 0, expired: 0, user_ids: [] };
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
    return { scanned: 0, expired: 0, user_ids: [] };
  }

  const userIds: string[] = [];
  for (const row of data) {
    const userId = String(row.user_id);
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

  return { scanned: data.length, expired: userIds.length, user_ids: userIds };
}
