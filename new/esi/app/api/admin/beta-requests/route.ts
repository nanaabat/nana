import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { env } from "@/config/env";
import { listBetaCodeRequests } from "@/lib/db/beta-code-requests";
import {
  countAvailableInviteCodes,
  DEFAULT_BETA_INVITE_COHORT,
} from "@/lib/db/invite-codes";
import { isBetaEmailConfigured } from "@/lib/email/send-beta-invite-email";

export async function GET(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  const cohort = env.ESI_BETA_INVITE_COHORT || DEFAULT_BETA_INVITE_COHORT;
  const [requests, availableCodes] = await Promise.all([
    listBetaCodeRequests(),
    countAvailableInviteCodes(cohort),
  ]);

  if (!requests) {
    return jsonError(request, 503, {
      code: "not_configured",
      message: "SUPABASE_SERVICE_ROLE_KEY required",
    });
  }

  const pending = requests.filter((r) => r.status === "pending").length;
  const accepted = requests.filter((r) => r.status === "accepted").length;

  return jsonOk(request, {
    requests,
    stats: {
      pending,
      accepted,
      rejected: requests.filter((r) => r.status === "rejected").length,
      available_codes: availableCodes ?? 0,
      email_configured: isBetaEmailConfigured(),
      cohort,
    },
  });
}
