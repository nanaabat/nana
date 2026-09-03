import { isBetaEngineerUser } from "@/lib/beta/membership";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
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
