import { hasActiveStripeSeat } from "@/lib/billing/require-subscription";
import { isDoudCampusStudentProduct } from "@/lib/doud-campus/program";
import { fetchUserSubscription } from "@/lib/db/subscriptions";
import { isFeatureEnabled } from "@/lib/features/flags";

export const DOUD_CAMPUS_FLAG = "doud_campus_beta";

/** Paid Student Beta. Version pins stay on the installer, not on the page. */
export async function userPaidDoudCampus(userId: string | null | undefined): Promise<boolean> {
  if (!userId) return false;
  const row = await fetchUserSubscription(userId).catch(() => null);
  return hasActiveStripeSeat(row) && isDoudCampusStudentProduct(row?.product);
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
