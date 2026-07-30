import { getBetaMembershipForUser } from "@/lib/beta/membership";
import { getCurrentUser } from "@/lib/auth/session";
import { getBetaCodeRequestByEmail } from "@/lib/db/beta-code-requests";
import { getTesterProfileByEmail } from "@/lib/db/beta-tester-profiles";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

const INVITEE_STATUSES = new Set(["agreement_sent", "signed", "accepted"]);

async function isActiveHeadLead(email: string | null | undefined): Promise<boolean> {
  if (!email) return false;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;
  const { data, error } = await admin
    .from("head_beta_leads")
    .select("id, status")
    .eq("email", email.trim().toLowerCase())
    .in("status", ["active", "invited"])
    .limit(1)
    .maybeSingle();
  if (error) {
    if (/head_beta_leads|relation|does not exist/i.test(error.message)) return false;
    return false;
  }
  return Boolean(data?.id);
}

/** Who can open the Beta rail hub (beta members, invitees, leads, staff). */
export async function canAccessBetaHub(params?: {
  userId?: string;
  email?: string | null;
}): Promise<{
  ok: boolean;
  userId: string | null;
  email: string | null;
  isStaff: boolean;
  isBetaEngineer: boolean;
  isInvitee: boolean;
  isLead: boolean;
}> {
  let userId = params?.userId ?? null;
  let email = params?.email ?? null;
  if (!userId) {
    const user = await getCurrentUser();
    userId = user?.id ?? null;
    email = user?.email ?? null;
  }
  const normalized = email?.trim().toLowerCase() || null;
  if (!userId) {
    return {
      ok: false,
      userId: null,
      email: null,
      isStaff: false,
      isBetaEngineer: false,
      isInvitee: false,
      isLead: false,
    };
  }

  const membership = await getBetaMembershipForUser(userId, normalized);
  if (membership.is_staff) {
    return {
      ok: true,
      userId,
      email: normalized,
      isStaff: true,
      isBetaEngineer: true,
      isInvitee: false,
      isLead: true,
    };
  }

  const [request, profile, isLead] = await Promise.all([
    normalized ? getBetaCodeRequestByEmail(normalized) : Promise.resolve(null),
    normalized ? getTesterProfileByEmail(normalized) : Promise.resolve(null),
    isActiveHeadLead(normalized),
  ]);

  const invitee =
    Boolean(request) &&
    INVITEE_STATUSES.has(request!.status) &&
    !request!.discontinued_at;
  const hasTesterProfile = Boolean(profile);
  const cohortLead = profile?.cohort === "head_lead";
  const isBetaEngineer = membership.is_beta_engineer;
  const ok = isBetaEngineer || invitee || hasTesterProfile || isLead || cohortLead;

  return {
    ok,
    userId,
    email: normalized,
    isStaff: false,
    isBetaEngineer,
    isInvitee: invitee,
    isLead: isLead || cohortLead,
  };
}
