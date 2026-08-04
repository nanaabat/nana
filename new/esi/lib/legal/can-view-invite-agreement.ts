import { isCurrentUserAdmin } from "@/lib/auth/require-admin";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessBetaHub } from "@/lib/beta/hub-access";
import { getBetaCodeRequestBySignToken } from "@/lib/db/beta-code-requests";
import { getHeadLeadApplicationBySignToken } from "@/lib/db/head-lead-applications";
import {
  getOpenTempEngineerByEmail,
  getTempEngineerBySignToken,
} from "@/lib/db/temporary-engineer-access";

export type InviteAgreementKind = "beta" | "head_lead" | "temp_engineer";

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
    } else if (params.kind === "head_lead") {
      if (await getHeadLeadApplicationBySignToken(token)) return true;
    } else if (params.kind === "temp_engineer") {
      if (await getTempEngineerBySignToken(token)) return true;
    }
  }
  if (params.kind === "beta") {
    const user = await getCurrentUser();
    if (user?.id) {
      const access = await canAccessBetaHub({ userId: user.id, email: user.email });
      if (access.ok) return true;
    }
  }
  if (params.kind === "temp_engineer") {
    const user = await getCurrentUser();
    const email = user?.email?.trim().toLowerCase();
    if (email) {
      const row = await getOpenTempEngineerByEmail(email);
      if (row) return true;
    }
  }
  return false;
}
