import { insertAnalyticsEventAdmin } from "@/lib/db/analytics";
import {
  inspectInviteCode,
  inviteCohortMatchesProduct,
  redeemInviteCode,
} from "@/lib/db/invite-codes";
import {
  getIndividualPlan,
  isIndividualPlanId,
  type IndividualPlanId,
} from "@/lib/pricing/individual-plans";
import {
  getTeamsPlan,
  isTeamsPlanId,
  type TeamsPlanId,
} from "@/lib/pricing/teams-plans";
import {
  checkoutProductRequiresInvite,
  normalizeCheckoutProduct,
  type CheckoutProduct,
} from "@/lib/pricing/checkout-product";

export type CheckoutInviteContext = {
  kind: "db";
  id: string;
  code: string;
  cohort_id: string | null;
  reusable: boolean;
  first_month_free: boolean;
};

export async function resolveCheckoutInvite(
  inviteCode?: string | null,
  product?: CheckoutProduct
): Promise<
  | { ok: true; invite: CheckoutInviteContext | null }
  | { ok: false; reason: string }
> {
  const normalizedProduct = product ? normalizeCheckoutProduct(product) : undefined;
  const requiresInvite = normalizedProduct
    ? checkoutProductRequiresInvite(normalizedProduct)
    : false;
  const trimmed = inviteCode?.trim();

  if (!trimmed) {
    if (requiresInvite) {
      return { ok: false, reason: "missing" };
    }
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

  if (requiresInvite && isIndividualPlanId(normalizedProduct as string)) {
    const plan = getIndividualPlan(normalizedProduct as IndividualPlanId);
    if (
      plan.inviteCohort &&
      !inviteCohortMatchesProduct(inspection.invite.cohort_id, plan.inviteCohort)
    ) {
      return { ok: false, reason: "wrong_tier" };
    }
  }

  if (requiresInvite && isTeamsPlanId(normalizedProduct as string)) {
    const plan = getTeamsPlan(normalizedProduct as TeamsPlanId);
    if (!inviteCohortMatchesProduct(inspection.invite.cohort_id, plan.inviteCohort)) {
      return { ok: false, reason: "wrong_tier" };
    }
  }

  return {
    ok: true,
    invite: {
      kind: "db",
      id: inspection.invite.id,
      code: inspection.invite.code,
      cohort_id: inspection.invite.cohort_id,
      reusable: inspection.invite.reusable,
      first_month_free: Boolean(inspection.invite.first_month_free),
    },
  };
}

export function inviteMetadata(invite: CheckoutInviteContext | null): {
  invite_code_id: string | null;
  invite_code: string;
  cohort_id: string;
  first_month_free: string;
} {
  if (!invite) {
    return {
      invite_code_id: null,
      invite_code: "",
      cohort_id: "",
      first_month_free: "",
    };
  }
  return {
    invite_code_id: invite.id,
    invite_code: invite.code,
    cohort_id: invite.cohort_id ?? "",
    first_month_free: invite.first_month_free ? "1" : "",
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
  product?: string;
}): Promise<void> {
  const meta = inviteMetadata(params.invite);
  await insertAnalyticsEventAdmin({
    user_id: params.userId,
    event: "beta.checkout.started",
    props: {
      billing_cycle: params.billingCycle,
      open_checkout: !params.invite,
      product: params.product ?? "individual",
      invite_optional: !params.invite,
    },
    cohort_id: meta.cohort_id || null,
    invite_code_id: meta.invite_code_id,
  });
}
