import { isSubscriptionRowActive } from "@/lib/billing/require-subscription";
import { isDoudCampusStudentProduct } from "@/lib/doud-campus/program";
import { fetchUserSubscription } from "@/lib/db/subscriptions";
import { isFeatureEnabled } from "@/lib/features/flags";
import type { UserSubscriptionRow } from "@/types/billing";

export const DOUD_CAMPUS_FLAG = "doud_campus_beta";

/**
 * Student Beta is open for a paid Stripe seat or a waived seat (no Stripe id)
 * while the period is still open.
 */
export function doudCampusSeatOpen(
  row:
    | Pick<UserSubscriptionRow, "status" | "stripe_subscription_id" | "current_period_end" | "product">
    | null
    | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!isDoudCampusStudentProduct(row?.product)) return false;
  return isSubscriptionRowActive(row, nowMs);
}

/** Paid or waived Student Beta. Version pins stay on the installer, not on the page. */
export async function userPaidDoudCampus(userId: string | null | undefined): Promise<boolean> {
  if (!userId) return false;
  const row = await fetchUserSubscription(userId).catch(() => null);
  return doudCampusSeatOpen(row);
}

/** Admins always see the campus page. Everyone else follows the feature ring. */
export function doudCampusExperienceOpen(surfaceOpen: boolean, isAdmin: boolean): boolean {
  return isAdmin || surfaceOpen;
}

/** Public page. A missing flag stays open. An off or staff ring can still close it. */
export async function doudCampusSurfaceOpen(email?: string | null): Promise<boolean> {
  try {
    const result = await isFeatureEnabled(DOUD_CAMPUS_FLAG, { email });
    if (result.reason === "unknown_flag") return true;
    return result.allowed;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (process.env.NODE_ENV !== "production" && message.includes("SUPABASE_SERVICE_ROLE_KEY")) {
      return true;
    }
    throw error;
  }
}
