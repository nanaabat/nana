import { isBetaEngineerUser } from "@/lib/beta/membership";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { fetchSubscriptionsByUserIds } from "@/lib/db/subscriptions";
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
 * Batch mark for feed cards (Ladder / Worlds / Yours peers).
 * Active subscription seats first, then the same email-aware path as profile
 * (`userHasTimeMachineMark`) so peer cards match own posts and /api/me.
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

  const unresolved = ids.filter((id) => out.get(id) !== true);
  if (unresolved.length > 0) {
    await Promise.all(
      unresolved.map(async (id) => {
        try {
          // Email lookup matters for staff / admin seats; null email missed those peers.
          if (await userHasTimeMachineMark(id)) out.set(id, true);
        } catch {
          /* leave false */
        }
      }),
    );
  }

  return out;
}
