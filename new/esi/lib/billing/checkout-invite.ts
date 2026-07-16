import { insertAnalyticsEventAdmin } from "@/lib/db/analytics";
import { inspectInviteCode, redeemInviteCode } from "@/lib/db/invite-codes";

export type CheckoutInviteContext = {
  kind: "db";
  id: string;
  code: string;
  cohort_id: string | null;
  reusable: boolean;
};

export async function resolveCheckoutInvite(
  inviteCode?: string | null
): Promise<
  | { ok: true; invite: CheckoutInviteContext | null }
  | { ok: false; reason: string }
> {
  const trimmed = inviteCode?.trim();
  // Public Beta Test / GOS path: pay monthly with no invite code.
  if (!trimmed) {
    return { ok: true, invite: null };
  }

  const inspection = await inspectInviteCode(trimmed);
  if (!inspection.ok) {
    return { ok: false, reason: inspection.reason };
  }
  if (inspection.complimentary) {
    return { ok: false, reason: "complimentary_use_activate" };
  }

  if (inspection.source !== "db") {
    return { ok: false, reason: "invalid" };
  }

  return {
    ok: true,
    invite: {
      kind: "db",
      id: inspection.invite.id,
      code: inspection.invite.code,
      cohort_id: inspection.invite.cohort_id,
      reusable: inspection.invite.reusable,
    },
  };
}

export function inviteMetadata(invite: CheckoutInviteContext | null): {
  invite_code_id: string | null;
  invite_code: string;
  cohort_id: string;
} {
  if (!invite) {
    return {
      invite_code_id: null,
      invite_code: "",
      cohort_id: "",
    };
  }
  return {
    invite_code_id: invite.id,
    invite_code: invite.code,
    cohort_id: invite.cohort_id ?? "",
  };
}

export async function redeemCheckoutInvite(
  invite: CheckoutInviteContext,
  userId: string
): Promise<void> {
  if (invite.reusable) return;
  try {
    await redeemInviteCode(invite.id, userId);
  } catch {
    // idempotent webhook retry
  }
}

export async function trackCheckoutStarted(params: {
  userId: string;
  invite: CheckoutInviteContext | null;
  billingCycle: string;
}): Promise<void> {
  const meta = inviteMetadata(params.invite);
  await insertAnalyticsEventAdmin({
    user_id: params.userId,
    event: "beta.checkout.started",
    props: {
      billing_cycle: params.billingCycle,
      open_checkout: false,
      product: "beta_test",
      invite_optional: !params.invite,
    },
    cohort_id: meta.cohort_id || null,
    invite_code_id: meta.invite_code_id,
  });
}
