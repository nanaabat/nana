import { isCurrentUserAdmin } from "@/lib/auth/require-admin";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessBetaHub } from "@/lib/beta/hub-access";
import { getBetaCodeRequestBySignToken } from "@/lib/db/beta-code-requests";
import { getHeadLeadApplicationBySignToken } from "@/lib/db/head-lead-applications";

export type InviteAgreementKind = "beta" | "head_lead";

/** Full invite-only agreement text: valid sign token, beta hub member, or admin session. */
export async function canViewInviteOnlyAgreement(params: {
  kind: InviteAgreementKind;
  token?: string | null;
}): Promise<boolean> {
  if (await isCurrentUserAdmin()) return true;
  const token = params.token?.trim() ?? "";
  if (token) {
    if (params.kind === "beta") {
      if (await getBetaCodeRequestBySignToken(token)) return true;
    } else if (await getHeadLeadApplicationBySignToken(token)) {
      return true;
    }
  }
  if (params.kind === "beta") {
    const user = await getCurrentUser();
    if (user?.id) {
      const access = await canAccessBetaHub({ userId: user.id, email: user.email });
      if (access.ok) return true;
    }
  }
  return false;
}
