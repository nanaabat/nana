import { getBetaMembershipForUser } from "@/lib/beta/membership";
import { getCurrentUser } from "@/lib/auth/session";

/** Who can open the Beta rail hub (testers + staff). */
export async function canAccessBetaHub(params?: {
  userId?: string;
  email?: string | null;
}): Promise<{
  ok: boolean;
  userId: string | null;
  email: string | null;
  isStaff: boolean;
  isBetaEngineer: boolean;
}> {
  let userId = params?.userId ?? null;
  let email = params?.email ?? null;
  if (!userId) {
    const user = await getCurrentUser();
    userId = user?.id ?? null;
    email = user?.email ?? null;
  }
  if (!userId) {
    return {
      ok: false,
      userId: null,
      email: null,
      isStaff: false,
      isBetaEngineer: false,
    };
  }
  const membership = await getBetaMembershipForUser(userId, email);
  return {
    ok: membership.is_beta_engineer || membership.is_staff,
    userId,
    email: email?.trim().toLowerCase() || null,
    isStaff: membership.is_staff,
    isBetaEngineer: membership.is_beta_engineer,
  };
}
