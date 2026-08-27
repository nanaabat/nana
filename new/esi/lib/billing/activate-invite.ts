import { insertAnalyticsEventAdmin } from "@/lib/db/analytics";
import { inspectInviteCode, redeemInviteCode } from "@/lib/db/invite-codes";
import { upsertUserSubscription } from "@/lib/db/subscriptions";
import {
  COMPLIMENTARY_ACCESS_DAYS,
  COMPLIMENTARY_REUSABLE_ACCESS_DAYS,
  complimentaryPeriodEndIso,
} from "@/lib/billing/complimentary-period";

/** Grant beta access without Stripe env override codes or DB complimentary invites. */
export async function activateComplimentaryBetaAccess(params: {
  userId: string;
  inviteCode: string;
  /** Override period end (ISO). Used for timed email grants. */
  periodEndIso?: string;
}): Promise<{ activated: true; current_period_end: string }> {
  const inspection = await inspectInviteCode(params.inviteCode);
  if (!inspection.ok) {
    throw new Error(`invite_${inspection.reason}`);
  }
  if (!inspection.complimentary) {
    throw new Error("invite_not_complimentary");
  }

  const reusable =
    inspection.source === "env" || (inspection.source === "db" && inspection.reusable);
  const periodEnd =
    params.periodEndIso?.trim() ||
    complimentaryPeriodEndIso(
      reusable ? COMPLIMENTARY_REUSABLE_ACCESS_DAYS : COMPLIMENTARY_ACCESS_DAYS
    );

  if (inspection.source === "env") {
    await upsertUserSubscription({
      user_id: params.userId,
      status: "active",
      current_period_end: periodEnd,
      invite_code_id: null,
      stripe_customer_id: null,
      stripe_subscription_id: null,
      product: "pro-beta",
    });

    await insertAnalyticsEventAdmin({
      user_id: params.userId,
      event: "beta.complimentary.activated",
      props: { code: inspection.code, source: "env", current_period_end: periodEnd },
      subscription_status: "active",
    });

    return { activated: true, current_period_end: periodEnd };
  }

  await upsertUserSubscription({
    user_id: params.userId,
    status: "active",
    current_period_end: periodEnd,
    invite_code_id: inspection.invite.id,
    stripe_customer_id: null,
    stripe_subscription_id: null,
    product: "pro-beta",
  });

  if (!inspection.reusable) {
    try {
      await redeemInviteCode(inspection.invite.id, params.userId);
    } catch {
      // Idempotent retry
    }
  }

  await insertAnalyticsEventAdmin({
    user_id: params.userId,
    event: "beta.complimentary.activated",
    props: {
      invite_code_id: inspection.invite.id,
      source: "db",
      current_period_end: periodEnd,
    },
    cohort_id: inspection.invite.cohort_id,
    invite_code_id: inspection.invite.id,
    subscription_status: "active",
  });

  return { activated: true, current_period_end: periodEnd };
}
