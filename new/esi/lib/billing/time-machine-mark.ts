import { isBetaEngineerUser } from "@/lib/beta/membership";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  fetchSubscriptionsByUserIds,
  fetchUserSubscription,
} from "@/lib/db/subscriptions";
import { isSubscriptionRowActive } from "@/lib/billing/require-subscription";
import type { PlanSlug } from "@/types/user";

/** Time Machine mark: paid seats, beta, and admins. Free has no mark until they pay. */
export function planHasTimeMachineMark(plan: PlanSlug | string | null | undefined): boolean {
  const p = String(plan || "free").trim().toLowerCase();
  return p !== "" && p !== "free";
}

/** Resolve whether this account may show the Time Machine mark on II.I / Line profiles. */
export async function userHasTimeMachineMark(
  userId: string,
  email?: string | null,
): Promise<boolean> {
  let resolvedEmail = email ?? null;
  if (!resolvedEmail) {
    const admin = createSupabaseServiceRoleClient();
    if (admin) {
      try {
        const { data } = await admin.auth.admin.getUserById(userId);
        resolvedEmail = data.user?.email ?? null;
      } catch {
        resolvedEmail = null;
      }
    }
  }
  return isBetaEngineerUser(userId, resolvedEmail);
}

/**
 * Batch mark for feed cards. Uses active subscription seats (paid / beta / complimentary).
 * Staff-without-sub still resolve on profile pages via `userHasTimeMachineMark`.
 */
export async function usersHaveTimeMachineMark(
  userIds: string[],
): Promise<Map<string, boolean>> {
  const out = new Map<string, boolean>();
  const ids = [...new Set(userIds.map((id) => String(id || "").trim()).filter(Boolean))];
  for (const id of ids) out.set(id, false);
  if (ids.length === 0) return out;

  const byId = await fetchSubscriptionsByUserIds(ids);
  for (const id of ids) {
    const row = byId.get(id);
    if (row && isSubscriptionRowActive(row)) out.set(id, true);
  }

  // Single-id fallback mirrors profile resolution when sub table is empty.
  if (ids.length === 1 && out.get(ids[0]) !== true) {
    const only = ids[0];
    const sub = await fetchUserSubscription(only).catch(() => null);
    if (sub && isSubscriptionRowActive(sub)) out.set(only, true);
  }

  return out;
}
