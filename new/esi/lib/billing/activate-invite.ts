import { insertAnalyticsEventAdmin } from "@/lib/db/analytics";
import { inspectInviteCode, redeemInviteCode } from "@/lib/db/invite-codes";
import { upsertUserSubscription } from "@/lib/db/subscriptions";

function complimentaryPeriodEnd(): string {
  const end = new Date();
  end.setFullYear(end.getFullYear() + 1);
  return end.toISOString();
}

/** Grant beta access without Stripe — env override codes or DB complimentary invites. */
export async function activateComplimentaryBetaAccess(params: {
  userId: string;
  inviteCode: string;
}): Promise<{ activated: true }> {
  const inspection = await inspectInviteCode(params.inviteCode);
  if (!inspection.ok) {
    throw new Error(`invite_${inspection.reason}`);
  }
  if (!inspection.complimentary) {
    throw new Error("invite_not_complimentary");
  }

  const periodEnd = complimentaryPeriodEnd();

  if (inspection.source === "env") {
    await upsertUserSubscription({
      user_id: params.userId,
      status: "active",
      current_period_end: periodEnd,
      invite_code_id: null,
    });

    await insertAnalyticsEventAdmin({
      user_id: params.userId,
      event: "beta.complimentary.activated",
      props: { code: inspection.code, source: "env" },
      subscription_status: "active",
    });

    return { activated: true };
  }

  await upsertUserSubscription({
    user_id: params.userId,
    status: "active",
    current_period_end: periodEnd,
    invite_code_id: inspection.invite.id,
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
    props: { invite_code_id: inspection.invite.id, source: "db" },
    cohort_id: inspection.invite.cohort_id,
    invite_code_id: inspection.invite.id,
    subscription_status: "active",
  });

  return { activated: true };
}
