/**
 * Models / Echo paid-beta unlock helpers.
 * Staff (ESI_ADMIN_EMAILS + team admins) always bypass the paid gate.
 */

import { isEmailAdmin } from "@/lib/auth/require-admin";
import { getBetaMembershipForUser } from "@/lib/beta/membership";

export async function userHasModelsProAccess(params: {
  userId: string | null | undefined;
  email: string | null | undefined;
}): Promise<{ hasPro: boolean; isStaff: boolean }> {
  const email = params.email?.trim() || null;
  const isStaff = email ? await isEmailAdmin(email) : false;
  if (isStaff) return { hasPro: true, isStaff: true };
  if (!params.userId) return { hasPro: false, isStaff: false };

  const membership = await getBetaMembershipForUser(params.userId, email);
  const hasPro =
    membership.is_staff ||
    Boolean(membership.subscription_status && membership.plan_label !== "Free") ||
    membership.plan_label.toLowerCase().includes("pro");
  return { hasPro, isStaff: membership.is_staff };
}
