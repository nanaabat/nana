import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { isResendConfigured } from "@/lib/email/resend";
import { sendBetaAgreementEmail } from "@/lib/email/send-beta-agreement-email";
import { sendHeadLeadAgreementEmail } from "@/lib/email/send-head-lead-agreement-email";
import type { BetaLegalDocId } from "@/lib/legal/beta-program-agreements";

export async function POST(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  if (!isResendConfigured()) {
    return jsonError(request, 503, {
      code: "email_not_configured",
      message: "Set ESI_RESEND_API_KEY and ESI_EMAIL_FROM in Vercel env",
    });
  }

  let body: {
    doc?: BetaLegalDocId;
    to?: string;
    name?: string;
    cohort_id?: string;
    invite_code?: string;
    payout_policy?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const doc = body.doc;
  const to = body.to?.trim().toLowerCase();
  if (!to || !to.includes("@")) {
    return jsonError(request, 400, { code: "validation_error", message: "Valid to email required" });
  }
  if (doc !== "beta_agreement" && doc !== "head_lead_agreement") {
    return jsonError(request, 400, {
      code: "validation_error",
      message: 'doc must be "beta_agreement" or "head_lead_agreement"',
    });
  }

  if (doc === "beta_agreement") {
    const result = await sendBetaAgreementEmail({
      to,
      name: body.name,
      inviteCode: body.invite_code,
    });
    if (!result.ok) {
      return jsonError(request, 502, {
        code: "email_send_failed",
        message: "Could not send beta agreement email",
        details: result.detail,
      });
    }
    return jsonOk(request, { ok: true, doc, email_id: result.id });
  }

  const name = body.name?.trim();
  if (!name) {
    return jsonError(request, 400, {
      code: "validation_error",
      message: "name required for Head Lead contract",
    });
  }

  const result = await sendHeadLeadAgreementEmail({
    to,
    name,
    cohortId: body.cohort_id,
    payoutPolicy: body.payout_policy,
  });
  if (!result.ok) {
    return jsonError(request, 502, {
      code: "email_send_failed",
      message: "Could not send Head Lead agreement email",
      details: result.detail,
    });
  }
  return jsonOk(request, { ok: true, doc, email_id: result.id });
}
