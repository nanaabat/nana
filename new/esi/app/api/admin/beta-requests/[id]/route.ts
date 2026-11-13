import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { env } from "@/config/env";
import { resolveMarketingAppOrigin } from "@/lib/config/public-hosts";
import {
  getRejectionReason,
  resolveFutureCategory,
  type BetaRejectionReasonId,
} from "@/lib/beta/future-pipeline";
import {
  getBetaCodeRequestById,
  markBetaAgreementSent,
  markBetaCodeRequestComms,
  markBetaRequestRejected,
  touchBetaRequestInviteEmailSent,
} from "@/lib/db/beta-code-requests";
import {
  continueBetaRequest,
  discontinueBetaRequest,
  ensureTesterProfileOnAccept,
} from "@/lib/db/beta-tester-profiles";
import {
  sendManualReportPrompt,
  sendManualWeeklyCheckin,
} from "@/lib/issues/manual-prompt";
import { getIntroBookingById } from "@/lib/db/beta-intro-bookings";
import {
  acceptRequestWithInviteCode,
  DEFAULT_BETA_INVITE_COHORT,
  getInviteCodeById,
} from "@/lib/db/invite-codes";
import { sendApplicantOnboardingEmails } from "@/lib/email/send-applicant-onboarding";
import { sendBetaInviteEmail } from "@/lib/email/send-beta-invite-email";
import {
  betaAgreementSignUrl,
  sendBetaAgreementEmail,
} from "@/lib/email/send-beta-agreement-email";
import { sendBetaRejectionEmail } from "@/lib/email/send-beta-rejection-email";
import { isResendConfigured } from "@/lib/email/resend";
import {
  applyOneMonthFreeOverrideToInvite,
  grantOneMonthFreeForBetaRequest,
  requestHasOneMonthFreeOverride,
} from "@/lib/billing/grant-one-month-free";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const gate = await requireAdminCapability(request, "beta_invites");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const { id } = await context.params;
  let body: { action?: string; notes?: string; rejectionReason?: string; name?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const action = body.action?.trim();
  if (
    action !== "accept" &&
    action !== "reject" &&
    action !== "send_agreement" &&
    action !== "resend_agreement" &&
    action !== "resend_onboarding" &&
    action !== "resend_invite" &&
    action !== "discontinue" &&
    action !== "continue" &&
    action !== "send_report_prompt" &&
    action !== "send_weekly_checkin" &&
    action !== "grant_one_month_free"
  ) {
    return jsonError(request, 400, {
      code: "invalid_action",
      message:
        'action must be "accept", "reject", "send_agreement", "resend_agreement", "resend_onboarding", "resend_invite", "discontinue", "continue", "send_report_prompt", "send_weekly_checkin", or "grant_one_month_free"',
    });
  }

  const betaRequest = await getBetaCodeRequestById(id);
  if (!betaRequest) {
    return jsonError(request, 404, { code: "not_found", message: "Request not found" });
  }

  if (action === "send_report_prompt") {
    const result = await sendManualReportPrompt({
      betaRequestId: id,
      adminEmail: admin.email,
    });
    if (!result.ok) {
      return jsonError(request, result.reason === "already_sent_today" ? 409 : 400, {
        code: result.reason,
        message:
          result.reason === "already_sent_today"
            ? "A manual report prompt was already sent today (ET)."
            : result.detail || result.reason,
      });
    }
    return jsonOk(request, {
      ok: true,
      stage: result.stage,
      resendId: result.resendId,
    });
  }

  if (action === "send_weekly_checkin") {
    const result = await sendManualWeeklyCheckin({
      betaRequestId: id,
      adminEmail: admin.email,
    });
    if (!result.ok) {
      return jsonError(request, result.reason === "already_sent_today" ? 409 : 400, {
        code: result.reason,
        message:
          result.reason === "already_sent_today"
            ? "A manual weekly check-in was already sent this week."
            : result.detail || result.reason,
      });
    }
    return jsonOk(request, {
      ok: true,
      stage: result.stage,
      resendId: result.resendId,
    });
  }

  if (action === "discontinue") {
    if (betaRequest.status !== "accepted") {
      return jsonError(request, 409, {
        code: "not_accepted",
        message: "Only accepted testers can be discontinued.",
      });
    }
    if (betaRequest.discontinued_at) {
      return jsonError(request, 409, {
        code: "already_discontinued",
        message: "This tester is already discontinued.",
      });
    }
    const ok = await discontinueBetaRequest({
      requestId: id,
      adminUserId: admin.id,
      reason: body.notes?.trim() || null,
    });
    if (!ok) {
      return jsonError(request, 502, {
        code: "discontinue_failed",
        message: "Could not discontinue tester.",
      });
    }
    const updated = await getBetaCodeRequestById(id);
    return jsonOk(request, { ok: true, request: updated, discontinued: true });
  }

  if (action === "continue") {
    if (betaRequest.status !== "accepted") {
      return jsonError(request, 409, {
        code: "not_accepted",
        message: "Only accepted testers can be continued for another month.",
      });
    }
    const ok = await continueBetaRequest({ requestId: id });
    if (!ok) {
      return jsonError(request, 502, {
        code: "continue_failed",
        message: "Could not extend the program window.",
      });
    }
    const updated = await getBetaCodeRequestById(id);
    return jsonOk(request, { ok: true, request: updated, continued: true });
  }

  if (action === "grant_one_month_free") {
    const result = await grantOneMonthFreeForBetaRequest({
      requestId: id,
      adminEmail: admin.email,
    });
    if (!result.ok) {
      const status =
        result.reason === "not_found"
          ? 404
          : result.reason === "rejected"
            ? 409
            : 502;
      return jsonError(request, status, {
        code: result.reason,
        message:
          result.reason === "rejected"
            ? "Cannot grant free access on a rejected application."
            : result.reason === "not_found"
              ? "Request not found"
              : result.detail || "Could not grant 1 month free.",
      });
    }
    const updated = await getBetaCodeRequestById(id);
    return jsonOk(request, {
      ok: true,
      request: updated,
      one_month_free: true,
      path: result.path,
      invite_code: result.invite_code ?? null,
      current_period_end: result.current_period_end ?? null,
      already: Boolean(result.already),
    });
  }

  if (action === "resend_onboarding") {
    if (!isResendConfigured()) {
      return jsonError(request, 503, {
        code: "email_not_configured",
        message: "Set ESI_RESEND_API_KEY and ESI_EMAIL_FROM in Vercel env (e.g. Esi <hello@yourdomain.com>)",
      });
    }

    let kickoffStartsAt = betaRequest.intro_call_booked_at;
    let kickoffEndsAt: string | null = null;
    let bookingId = betaRequest.intro_booking_id;

    if (bookingId) {
      const booking = await getIntroBookingById(bookingId);
      if (booking && booking.status === "confirmed") {
        kickoffStartsAt = booking.starts_at;
        kickoffEndsAt = booking.ends_at;
        bookingId = booking.id;
      }
    }

    // If we only have a start time, assume a 1-hour slot for the calendar invite.
    if (kickoffStartsAt && !kickoffEndsAt) {
      kickoffEndsAt = new Date(new Date(kickoffStartsAt).getTime() + 60 * 60 * 1000).toISOString();
    }

    const name = body.name?.trim() || betaRequest.name || null;

    const onboarding = await sendApplicantOnboardingEmails({
      name,
      email: betaRequest.email,
      phone: betaRequest.phone,
      kickoffStartsAt,
      kickoffEndsAt,
      bookingId: bookingId ?? (kickoffStartsAt ? betaRequest.id : null),
    });

    await markBetaCodeRequestComms(betaRequest.email, {
      zoomInviteSent: onboarding.zoomInviteSent,
    });

    if (!onboarding.receivedSent && !onboarding.zoomInviteSent) {
      return jsonError(request, 502, {
        code: "email_send_failed",
        message:
          "Could not send thank-you or Zoom email. Check Resend domain (tryesi.com) and ESI_EMAIL_FROM.",
        details: { reason: onboarding.reason },
      });
    }

    return jsonOk(request, {
      ok: true,
      received_email_sent: onboarding.receivedSent,
      zoom_invite_sent: onboarding.zoomInviteSent,
      to: betaRequest.email,
    });
  }

  if (action === "send_agreement" || action === "resend_agreement") {
    if (action === "send_agreement" && betaRequest.status !== "pending") {
      return jsonError(request, 409, {
        code: "already_processed",
        message: `Request is already ${betaRequest.status}`,
      });
    }
    if (action === "resend_agreement" && betaRequest.status !== "agreement_sent") {
      return jsonError(request, 409, {
        code: "not_agreement_sent",
        message: "Resend agreement only works when status is agreement_sent.",
      });
    }

    if (!isResendConfigured()) {
      return jsonError(request, 503, {
        code: "email_not_configured",
        message: "Set ESI_RESEND_API_KEY and ESI_EMAIL_FROM in Vercel env",
      });
    }

    const marked = await markBetaAgreementSent({ requestId: id });
    if (!marked?.agreement_sign_token) {
      return jsonError(request, 502, {
        code: "token_failed",
        message: "Could not prepare agreement sign token.",
      });
    }

    const signUrl = betaAgreementSignUrl(marked.agreement_sign_token);
    const emailResult = await sendBetaAgreementEmail({
      to: betaRequest.email,
      name: betaRequest.name,
      signUrl,
    });

    if (!emailResult.ok) {
      return jsonError(request, 502, {
        code: "email_send_failed",
        message: "Could not send agreement email",
        details: emailResult.detail,
      });
    }

    return jsonOk(request, {
      ok: true,
      request: marked,
      agreement_sent: true,
      email_id: emailResult.id,
      sign_url: signUrl,
      resent: action === "resend_agreement",
    });
  }

  if (action === "resend_invite") {
    if (betaRequest.status !== "accepted" || !betaRequest.invite_code_id) {
      return jsonError(request, 409, {
        code: "not_accepted",
        message: "Resend invite only works after a request has been accepted with a code.",
      });
    }

    if (!isResendConfigured()) {
      return jsonError(request, 503, {
        code: "email_not_configured",
        message: "Set ESI_RESEND_API_KEY and ESI_EMAIL_FROM in Vercel env",
      });
    }

    const invite =
      (betaRequest.invite_code
        ? { id: betaRequest.invite_code_id, code: betaRequest.invite_code }
        : null) ?? (await getInviteCodeById(betaRequest.invite_code_id));

    if (!invite?.code) {
      return jsonError(request, 404, {
        code: "invite_missing",
        message: "Assigned invite code could not be loaded.",
      });
    }

    const emailResult = await sendBetaInviteEmail({
      to: betaRequest.email,
      inviteCode: invite.code,
    });
    if (!emailResult.ok) {
      return jsonError(request, 502, {
        code: "email_send_failed",
        message: "Could not resend invite email",
        details: emailResult.detail,
      });
    }

    await touchBetaRequestInviteEmailSent(id);

    const updated = await getBetaCodeRequestById(id);
    return jsonOk(request, {
      ok: true,
      request: updated,
      email_id: emailResult.id,
      invite_code: invite.code,
      checkout_url: `${resolveMarketingAppOrigin(env.NEXT_PUBLIC_APP_URL)}/checkout?invite=${encodeURIComponent(invite.code)}`,
      resent: true,
    });
  }

  if (action === "reject") {
    if (
      betaRequest.status !== "pending" &&
      betaRequest.status !== "agreement_sent" &&
      betaRequest.status !== "signed"
    ) {
      return jsonError(request, 409, {
        code: "already_processed",
        message: `Request is already ${betaRequest.status}`,
      });
    }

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

  // action === "accept"
  if (betaRequest.status !== "signed") {
    return jsonError(request, 409, {
      code: "agreement_required",
      message:
        betaRequest.status === "pending"
          ? "Send the agreement first. Applicant must sign before you can accept and email an invite code."
          : betaRequest.status === "agreement_sent"
            ? "Waiting for the applicant to sign the agreement before accept."
            : `Request is already ${betaRequest.status}`,
    });
  }

  const claimed = await acceptRequestWithInviteCode({
    requestId: id,
    adminUserId: admin.id,
    cohortId: env.ESI_BETA_INVITE_COHORT || DEFAULT_BETA_INVITE_COHORT,
  });

  if (!claimed.ok) {
    if (claimed.reason === "no_codes") {
      return jsonError(request, 503, {
        code: "no_codes_available",
        message:
          "No unused single-use invite codes in the beta-2026-06-27 pool. Import more codes in Supabase.",
      });
    }
    if (claimed.reason === "not_pending") {
      return jsonError(request, 409, {
        code: "already_processed",
        message: "Request is no longer signed / available to accept",
      });
    }
    return jsonError(request, 503, {
      code: claimed.reason,
      message: claimed.detail ?? "Could not reserve an invite code",
    });
  }

  const invite = claimed.invite;

  if (requestHasOneMonthFreeOverride(betaRequest)) {
    const applied = await applyOneMonthFreeOverrideToInvite({
      inviteId: invite.id,
      email: betaRequest.email,
      adminEmail: admin.email,
    });
    if (!applied.ok) {
      console.error(
        "[admin/beta-requests] one_month_free apply failed",
        applied.reason,
      );
    }
  }

  const emailResult = await sendBetaInviteEmail({
    to: betaRequest.email,
    inviteCode: invite.code,
  });

  if (!emailResult.ok) {
    if (emailResult.reason === "not_configured") {
      return jsonError(request, 503, {
        code: "email_not_configured",
        message: `Invite ${invite.code} was reserved but email is not configured. Use Resend invite from admin.`,
        details: { invite_code: invite.code },
      });
    }
    return jsonError(request, 502, {
      code: "email_send_failed",
      message: `Invite ${invite.code} was reserved but the email failed. Use Resend invite — do not Approve again.`,
      details: { ...emailResult, invite_code: invite.code },
    });
  }

  await ensureTesterProfileOnAccept({
    email: betaRequest.email,
    name: betaRequest.name,
    betaRequestId: id,
    warmJoinId: betaRequest.warm_join_id ?? null,
  });

  const updated = await getBetaCodeRequestById(id);
  return jsonOk(request, {
    ok: true,
    request: updated,
    email_id: emailResult.id,
    invite_code: invite.code,
    checkout_url: `${resolveMarketingAppOrigin(env.NEXT_PUBLIC_APP_URL)}/checkout?invite=${encodeURIComponent(invite.code)}`,
  });
}