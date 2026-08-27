/**
 * Volunteer engineer seats: complimentary Pro Beta caps, never Admin OS.
 * Countable via user_subscriptions.product = volunteer_engineer (no Stripe ids).
 */
import {
  COMPLIMENTARY_REUSABLE_ACCESS_DAYS,
  complimentaryPeriodEndIso,
} from "@/lib/billing/complimentary-period";
import { upsertUserSubscription } from "@/lib/db/subscriptions";
import { findAuthUserIdByEmail } from "@/lib/db/vault-collaborator-invites";

/** Stored on user_subscriptions.product for waived volunteer seats. */
export const VOLUNTEER_ENGINEER_PRODUCT = "volunteer_engineer";

export function isVolunteerEngineerProduct(
  product: string | null | undefined
): boolean {
  const key = (product ?? "").trim().toLowerCase();
  return key === VOLUNTEER_ENGINEER_PRODUCT || key === "volunteer-engineer";
}

export type GrantVolunteerEngineerResult =
  | {
      ok: true;
      user_id: string;
      product: typeof VOLUNTEER_ENGINEER_PRODUCT;
      current_period_end: string;
    }
  | { ok: false; reason: "user_unresolved" | "upsert_failed"; detail?: string };

/**
 * Activate a long complimentary Pro Beta seat tagged volunteer_engineer.
 * Does not touch esi_team_admins or ESI_ADMIN_EMAILS.
 */
export async function grantVolunteerEngineerSeat(params: {
  email: string;
  /** Access window in days (default 365). */
  days?: number;
}): Promise<GrantVolunteerEngineerResult> {
  const email = params.email.trim().toLowerCase();
  if (!email) return { ok: false, reason: "user_unresolved", detail: "empty_email" };

  const userId = await findAuthUserIdByEmail(email);
  if (!userId) return { ok: false, reason: "user_unresolved" };

  const days = params.days ?? COMPLIMENTARY_REUSABLE_ACCESS_DAYS;
  const current_period_end = complimentaryPeriodEndIso(days);

  try {
    await upsertUserSubscription({
      user_id: userId,
      status: "active",
      current_period_end,
      invite_code_id: null,
      stripe_customer_id: null,
      stripe_subscription_id: null,
      product: VOLUNTEER_ENGINEER_PRODUCT,
      canceled_at: null,
    });
  } catch (e) {
    return {
      ok: false,
      reason: "upsert_failed",
      detail: e instanceof Error ? e.message : String(e),
    };
  }

  return {
    ok: true,
    user_id: userId,
    product: VOLUNTEER_ENGINEER_PRODUCT,
    current_period_end,
  };
}
