import { isCurrentUserAdmin } from "@/lib/auth/require-admin";
import { getBetaCodeRequestBySignToken } from "@/lib/db/beta-code-requests";
import { getHeadLeadApplicationBySignToken } from "@/lib/db/head-lead-applications";

export type InviteAgreementKind = "beta" | "head_lead";

/** Full invite-only agreement text: valid sign token or admin session. */
export async function canViewInviteOnlyAgreement(params: {
  kind: InviteAgreementKind;
  token?: string | null;
}): Promise<boolean> {
  if (await isCurrentUserAdmin()) return true;
  const token = params.token?.trim() ?? "";
  if (!token) return false;
  if (params.kind === "beta") {
    return Boolean(await getBetaCodeRequestBySignToken(token));
  }
  return Boolean(await getHeadLeadApplicationBySignToken(token));
}
