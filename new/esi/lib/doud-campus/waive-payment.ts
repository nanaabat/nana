import { hasActiveStripeSeat } from "@/lib/billing/require-subscription";
import { insertAnalyticsEventAdmin } from "@/lib/db/analytics";
import {
  findDoudCampusSignupByContactEmail,
  getDoudCampusSignupByUserId,
  markDoudCampusFirstMonthWaived,
} from "@/lib/db/doud-campus-signups";
import { fetchUserSubscriptionAdmin } from "@/lib/db/subscriptions";
import { findAuthUserIdByEmail } from "@/lib/db/vault-collaborator-invites";

export type WaiveDoudCampusFailure =
  | "invalid_email"
  | "signup_missing"
  | "stripe_seat"
  | "write_failed";

export type WaiveDoudCampusResult =
  | { ok: true; email: string; already: boolean }
  | { ok: false; reason: WaiveDoudCampusFailure };

/**
 * Waive the first month only (when campus billing is enabled).
 * While billing is delayed globally, checkout is card-only and Stripe pause_collection blocks charges.
 */
export async function waiveDoudCampusFirstMonth(params: {
  email: string;
  adminEmail: string;
}): Promise<WaiveDoudCampusResult> {
  const email = params.email.trim().toLowerCase();
  if (!email.includes("@")) return { ok: false, reason: "invalid_email" };

  const existingSignup = await findDoudCampusSignupByContactEmail(email);
  let userId = existingSignup?.userId ?? null;
  if (!userId) {
    userId = await findAuthUserIdByEmail(email);
    if (userId && !existingSignup) {
      const linked = await getDoudCampusSignupByUserId(userId);
      if (linked) userId = linked.userId;
    }
  }
  if (userId) {
    const seat = await fetchUserSubscriptionAdmin(userId);
    if (hasActiveStripeSeat(seat)) return { ok: false, reason: "stripe_seat" };
  }

  const marked = await markDoudCampusFirstMonthWaived({
    email,
    adminEmail: params.adminEmail,
  });
  if (marked === "missing") return { ok: false, reason: "signup_missing" };
  if (marked === "failed") return { ok: false, reason: "write_failed" };

  const already = Boolean(existingSignup?.firstMonthWaivedAt);
  if (!already && marked.userId) {
    try {
      await insertAnalyticsEventAdmin({
        user_id: marked.userId,
        event: "doud_campus.first_month_waived",
        props: { waived_by: params.adminEmail },
        subscription_status: null,
      });
    } catch {
      // The flag is already stored. Analytics must not undo the waive.
    }
  }

  return { ok: true, email: marked.email, already };
}
