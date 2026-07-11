import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { env } from "@/config/env";
import {
  getRejectionReason,
  resolveFutureCategory,
  type BetaRejectionReasonId,
} from "@/lib/beta/future-pipeline";
import {
  getBetaCodeRequestById,
  markBetaRequestAccepted,
  markBetaRequestRejected,
} from "@/lib/db/beta-code-requests";
import { allocateUnusedInviteCode } from "@/lib/db/invite-codes";
import { sendBetaInviteEmail } from "@/lib/email/send-beta-invite-email";
import { sendBetaAgreementEmail } from "@/lib/email/send-beta-agreement-email";
import { sendBetaRejectionEmail } from "@/lib/email/send-beta-rejection-email";
import { isResendConfigured } from "@/lib/email/resend";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  const { id } = await context.params;
  let body: { action?: string; notes?: string; rejectionReason?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const action = body.action?.trim();
  if (action !== "accept" && action !== "reject") {
    return jsonError(request, 400, {
      code: "invalid_action",
      message: 'action must be "accept" or "reject"',
    });
  }

  const betaRequest = await getBetaCodeRequestById(id);
  if (!betaRequest) {
    return jsonError(request, 404, { code: "not_found", message: "Request not found" });
  }
  if (betaRequest.status !== "pending") {
    return jsonError(request, 409, {
      code: "already_processed",
      message: `Request is already ${betaRequest.status}`,
    });
  }

  if (action === "reject") {
    const reasonMeta = getRejectionReason(body.rejectionReason);
    if (!reasonMeta) {
      return jsonError(request, 400, {
        code: "rejection_reason_required",
        message: "Pick a reason why they are not a fit right now",
      });
    }

    if (!isResendConfigured()) {
      return jsonError(request, 503, {
        code: "email_not_configured",
        message: "Set ESI_RESEND_API_KEY and ESI_EMAIL_FROM in Vercel env",
      });
    }

    const emailResult = await sendBetaRejectionEmail({
      to: betaRequest.email,
      rejectionReasonId: reasonMeta.id as BetaRejectionReasonId,
    });

    if (!emailResult.ok) {
      return jsonError(request, 502, {
        code: "email_send_failed",
        message: "Could not send thank-you email",
        details: emailResult.detail,
      });
    }

    const sentAt = new Date().toISOString();
    const futureCategory = resolveFutureCategory(reasonMeta.id);
    const notes = [reasonMeta.label, body.notes?.trim()].filter(Boolean).join(" · ");

    await markBetaRequestRejected({
      requestId: id,
      adminUserId: admin.id,
      notes,
      rejectionReason: reasonMeta.id,
      futureCategory,
      rejectionEmailSentAt: sentAt,
    });

    const updated = await getBetaCodeRequestById(id);
    return jsonOk(request, {
      ok: true,
      request: updated,
      future_category: futureCategory,
      email_id: emailResult.id,
    });
  }

  const invite = await allocateUnusedInviteCode(env.ESI_BETA_INVITE_COHORT || null);
  if (!invite) {
    return jsonError(request, 503, {
      code: "no_codes_available",
      message: "No unused invite codes in the pool. Import more codes in Supabase.",
    });
  }

  const emailResult = await sendBetaInviteEmail({
    to: betaRequest.email,
    inviteCode: invite.code,
  });

  if (!emailResult.ok) {
    if (emailResult.reason === "not_configured") {
      return jsonError(request, 503, {
        code: "email_not_configured",
        message: "Set ESI_RESEND_API_KEY and ESI_EMAIL_FROM in Vercel env",
      });
    }
    return jsonError(request, 502, {
      code: "email_send_failed",
      message: "Could not send invite email",
      details: emailResult.detail,
    });
  }

  // Best-effort: confidentiality / trade-secret agreement after invite.
  const agreementResult = await sendBetaAgreementEmail({
    to: betaRequest.email,
    inviteCode: invite.code,
  });

  const sentAt = new Date().toISOString();
  await markBetaRequestAccepted({
    requestId: id,
    inviteCodeId: invite.id,
    adminUserId: admin.id,
    emailSentAt: sentAt,
  });

  const updated = await getBetaCodeRequestById(id);
  return jsonOk(request, {
    ok: true,
    request: updated,
    email_id: emailResult.id,
    invite_code: invite.code,
    agreement_email_id: agreementResult.ok ? agreementResult.id : null,
    agreement_sent: agreementResult.ok,
  });
}
