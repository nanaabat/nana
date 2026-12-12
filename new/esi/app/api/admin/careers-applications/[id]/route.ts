import { env } from "@/config/env";
import { productReplyTo } from "@/lib/config/doud-domain-env";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { listConfirmedIntroBookings, createIntroBooking } from "@/lib/db/beta-intro-bookings";
import { loadBlockingBookings } from "@/lib/scheduling/slot-service";
import {
  attachCareersInterviewBooking,
  createCareersInterviewRound,
  decideCareersRound,
  getCareersApplicationById,
  getCareersRoundById,
  getOpenCareersRound,
  linkCareersBetaInvite,
  listCareersRoundsForApplication,
  markCareersDeclined,
  markCareersHired,
  markCareersRoundCompleted,
} from "@/lib/db/careers-applications";
import { insertBetaCodeRequest, ensureBetaAgreementSignReady, getBetaCodeRequestById } from "@/lib/db/beta-code-requests";
import { acceptRequestWithInviteCode, getInviteCodeById } from "@/lib/db/invite-codes";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { sendCareersApplicationReceivedEmail } from "@/lib/email/send-careers-application-received";
import { sendCareersInterviewInvite } from "@/lib/email/send-careers-application-received";
import { sendBetaIntroBookingNotify } from "@/lib/email/send-beta-intro-booking-notify";
import { sendBetaInviteEmail } from "@/lib/email/send-beta-invite-email";
import {
  betaAgreementSignUrl,
  sendBetaAgreementEmail,
} from "@/lib/email/send-beta-agreement-email";
import { isResendConfigured, sendResendEmail } from "@/lib/email/resend";
import {
  ESI_EMAIL,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";
import { buildCheckoutPath } from "@/lib/pricing/tiers";
import {
  getCareersInterviewDurationMinutes,
  listAvailableCareersInterviewSlots,
} from "@/lib/scheduling/careers-interview";

type RouteContext = { params: Promise<{ id: string }> };

function formatSlot(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York",
  });
}

async function sendCareersDeclineEmail(params: {
  name: string;
  email: string;
  roleTitle: string;
  reason?: string | null;
}) {
  const subject = `Update on your Esi application · ${params.roleTitle}`;
  const text = withEmailSocialText(`Hi ${params.name.split(/\s+/)[0] || "there"},

Thank you for applying for ${params.roleTitle} at Esi. After review, we will not be moving forward at this time.

We appreciate the time you invested and wish you the best.

Esi`);
  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(params.name.split(/\s+/)[0] || "there")},</p>
  <p style="margin:0 0 16px;">Thank you for applying for <strong>${escHtml(params.roleTitle)}</strong>. After review, we will not be moving forward at this time.</p>
  <p style="margin:0;">We appreciate the time you invested and wish you the best.</p>`;
  return sendResendEmail({
    to: [params.email],
    subject,
    html: renderEsiEmail({
      eyebrow: "Esi · Careers",
      title: "Application update",
      bodyHtml,
    }),
    text,
    replyTo: productReplyTo(),
  });
}

export async function POST(request: Request, context: RouteContext) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const { id } = await context.params;
  let body: {
    action?: string;
    notes?: string;
    startsAt?: string;
    roundId?: string;
    decision?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const action = body.action?.trim();
  const allowed = new Set([
    "send_interview_slots",
    "book_interview",
    "mark_completed",
    "decide",
    "hire",
    "decline",
    "issue_beta",
    "resend_interview",
  ]);
  if (!action || !allowed.has(action)) {
    return jsonError(request, 400, {
      code: "invalid_action",
      message:
        "action must be send_interview_slots, book_interview, mark_completed, decide, hire, decline, issue_beta, or resend_interview",
    });
  }

  const application = await getCareersApplicationById(id);
  if (!application) {
    return jsonError(request, 404, { code: "not_found", message: "Application not found" });
  }

  if (action === "send_interview_slots") {
    if (application.status === "declined" || application.pipeline_stage === "rejected") {
      return jsonError(request, 410, { code: "closed", message: "Application is closed" });
    }
    if (!isResendConfigured()) {
      return jsonError(request, 503, {
        code: "email_not_configured",
        message: "Set ESI_RESEND_API_KEY and ESI_EMAIL_FROM",
      });
    }

    let openRound = await getOpenCareersRound(id);
    if (!openRound) {
      const rounds = await listCareersRoundsForApplication(id);
      const nextNumber = (rounds[rounds.length - 1]?.round_number ?? 0) + 1 || 1;
      const created = await createCareersInterviewRound({
        applicationId: id,
        roundNumber: nextNumber,
      });
      if (!created.ok) {
        return jsonError(request, 502, {
          code: "round_failed",
          message: created.detail ?? "Could not create interview round",
        });
      }
      openRound = created.round;
    }

    const durationMinutes =
      openRound.duration_minutes ||
      getCareersInterviewDurationMinutes(openRound.round_number);

    let earliestSlots: { startsAt: string; label: string }[] = [];
    try {
      const existing = await loadBlockingBookings();
      earliestSlots = listAvailableCareersInterviewSlots(
        existing.map((b) => ({
          host_email: b.host_email,
          starts_at: b.starts_at,
          ends_at: b.ends_at,
        })),
        new Date(),
        { horizonDays: 14, durationMinutes, maxSlots: 8 },
      ).map((s) => ({ startsAt: s.startsAt, label: formatSlot(s.startsAt) }));
    } catch (e) {
      console.error("[admin/careers] slots", e instanceof Error ? e.message : e);
    }

    const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    const scheduleUrl = `${base}/careers/${encodeURIComponent(application.role_slug)}/apply?applicationId=${encodeURIComponent(id)}&email=${encodeURIComponent(application.email)}#schedule`;

    const sent = await sendCareersApplicationReceivedEmail({
      name: application.name,
      email: application.email,
      roleTitle: application.role_title,
      applicationId: id,
      earliestSlots,
      scheduleUrl,
    });
    if (!sent.ok) {
      return jsonError(request, 502, {
        code: "email_failed",
        message: "Could not send interview slots email",
      });
    }

    return jsonOk(request, {
      ok: true,
      to: application.email,
      roundId: openRound.id,
      roundNumber: openRound.round_number,
      durationMinutes,
      slots_count: earliestSlots.length,
      scheduleUrl,
    });
  }

  if (action === "book_interview") {
    const startsAt = body.startsAt?.trim();
    if (!startsAt) {
      return jsonError(request, 400, {
        code: "missing_starts_at",
        message: "startsAt is required",
      });
    }

    let openRound = await getOpenCareersRound(id);
    if (!openRound) {
      const rounds = await listCareersRoundsForApplication(id);
      const nextNumber = (rounds[rounds.length - 1]?.round_number ?? 0) + 1 || 1;
      const created = await createCareersInterviewRound({
        applicationId: id,
        roundNumber: nextNumber,
      });
      if (!created.ok) {
        return jsonError(request, 502, {
          code: "round_failed",
          message: "Could not create interview round",
        });
      }
      openRound = created.round;
    }

    const durationMinutes =
      openRound.duration_minutes ||
      getCareersInterviewDurationMinutes(openRound.round_number);

    const booked = await createIntroBooking({
      applicantEmail: application.email,
      startsAt,
      bookingKind: "careers_interview",
      durationMinutes,
    });
    if (!booked.ok) {
      return jsonError(request, booked.reason === "not_configured" ? 503 : 409, {
        code: booked.reason,
        message:
          booked.reason === "slot_unavailable"
            ? "That time is unavailable"
            : "Scheduling not configured",
      });
    }

    await attachCareersInterviewBooking({
      applicationId: id,
      bookingId: booked.booking.id,
      roundId: openRound.id,
      roundNumber: openRound.round_number,
    });

    let inviteSent = false;
    if (isResendConfigured()) {
      const invite = await sendCareersInterviewInvite({
        name: application.name,
        email: application.email,
        roleTitle: application.role_title,
        startsAt: booked.booking.starts_at,
        endsAt: booked.booking.ends_at,
        bookingId: booked.booking.id,
      });
      inviteSent = invite.ok;
      await sendBetaIntroBookingNotify({
        applicantEmail: application.email,
        startsAt: booked.booking.starts_at,
        endsAt: booked.booking.ends_at,
        hostEmail: booked.booking.host_email,
        bookingId: booked.booking.id,
        kindLabel: `Careers interview · round ${openRound.round_number}`,
      });
    }

    return jsonOk(request, {
      ok: true,
      bookingId: booked.booking.id,
      roundId: openRound.id,
      roundNumber: openRound.round_number,
      durationMinutes,
      startsAt: booked.booking.starts_at,
      endsAt: booked.booking.ends_at,
      inviteSent,
    });
  }

  if (action === "resend_interview") {
    if (!application.interview_booking_id) {
      return jsonError(request, 400, {
        code: "no_booking",
        message: "No interview booking to resend",
      });
    }
    const existing = await listConfirmedIntroBookings();
    const booking = existing?.find((b) => b.id === application.interview_booking_id);
    if (!booking) {
      return jsonError(request, 404, {
        code: "booking_missing",
        message: "Booking not found",
      });
    }
    if (!isResendConfigured()) {
      return jsonError(request, 503, {
        code: "email_not_configured",
        message: "Email not configured",
      });
    }
    const invite = await sendCareersInterviewInvite({
      name: application.name,
      email: application.email,
      roleTitle: application.role_title,
      startsAt: booking.starts_at,
      endsAt: booking.ends_at,
      bookingId: booking.id,
    });
    if (!invite.ok) {
      return jsonError(request, 502, {
        code: "email_failed",
        message: "Could not resend interview invite",
      });
    }
    return jsonOk(request, { ok: true, to: application.email });
  }

  if (action === "mark_completed") {
    const roundId = body.roundId?.trim();
    let round = roundId ? await getCareersRoundById(roundId) : null;
    if (!round) {
      const rounds = await listCareersRoundsForApplication(id);
      round = [...rounds].reverse().find((r) => r.status === "booked") ?? null;
    }
    if (!round) {
      return jsonError(request, 400, {
        code: "no_round",
        message: "No booked round to mark completed",
      });
    }
    const result = await markCareersRoundCompleted({
      roundId: round.id,
      applicationId: id,
    });
    if (!result.ok) {
      return jsonError(request, 502, {
        code: "update_failed",
        message: result.detail ?? "Could not mark completed",
      });
    }
    return jsonOk(request, { ok: true, roundId: round.id });
  }

  if (action === "decide") {
    const decision = body.decision?.trim() as
      | "next_interview"
      | "reject"
      | "advance"
      | "hire"
      | undefined;
    if (
      decision !== "next_interview" &&
      decision !== "reject" &&
      decision !== "advance" &&
      decision !== "hire"
    ) {
      return jsonError(request, 400, {
        code: "invalid_decision",
        message: "decision must be next_interview, reject, advance, or hire",
      });
    }

    let round = body.roundId?.trim()
      ? await getCareersRoundById(body.roundId.trim())
      : null;
    if (!round) {
      const rounds = await listCareersRoundsForApplication(id);
      round =
        [...rounds].reverse().find((r) => r.status === "completed" && !r.decision) ??
        [...rounds].reverse().find((r) => r.status === "booked" || r.status === "completed") ??
        null;
    }
    if (!round) {
      return jsonError(request, 400, {
        code: "no_round",
        message: "No interview round to decide on",
      });
    }

    if (round.status === "booked") {
      await markCareersRoundCompleted({ roundId: round.id, applicationId: id });
    }

    const nextRoundNumber = round.round_number + 1;
    const result = await decideCareersRound({
      roundId: round.id,
      applicationId: id,
      decision,
      notes: body.notes,
      adminUserId: admin.id,
      nextRoundNumber,
    });
    if (!result.ok) {
      const detail = "detail" in result ? result.detail : undefined;
      return jsonError(request, 502, {
        code: "decide_failed",
        message: detail?.trim() || "Could not save decision",
      });
    }

    if (decision === "reject" && isResendConfigured()) {
      await sendCareersDeclineEmail({
        name: application.name,
        email: application.email,
        roleTitle: application.role_title,
        reason: body.notes,
      });
    }

    return jsonOk(request, {
      ok: true,
      decision,
      nextRoundId: "nextRound" in result ? result.nextRound?.id : undefined,
      nextRoundNumber: "nextRound" in result ? result.nextRound?.round_number : undefined,
    });
  }

  if (action === "decline") {
    const result = await markCareersDeclined({
      applicationId: id,
      reason: body.notes,
    });
    if (!result.ok) {
      return jsonError(request, 502, { code: "decline_failed", message: "Could not decline" });
    }
    if (isResendConfigured()) {
      await sendCareersDeclineEmail({
        name: application.name,
        email: application.email,
        roleTitle: application.role_title,
        reason: body.notes,
      });
    }
    return jsonOk(request, { ok: true });
  }

  if (action === "hire") {
    const result = await markCareersHired({
      applicationId: id,
      adminUserId: admin.id,
      notes: body.notes,
      actorEmail: admin.email,
    });
    if (!result.ok) {
      if (result.reason === "not_ready") {
        return jsonError(request, 409, {
          code: "not_ready",
          message:
            "Mark Move forward / offer after interviews before hiring. Hire is gated to the offer stage.",
        });
      }
      return jsonError(request, 502, { code: "hire_failed", message: "Could not mark hired" });
    }
    return jsonOk(request, {
      ok: true,
      already: result.already,
      person_id: result.personId,
    });
  }

  if (action === "issue_beta") {
    if (application.pipeline_stage !== "hired" && application.status !== "hired") {
      return jsonError(request, 409, {
        code: "not_hired",
        message: "Mark hired first, then issue a beta invite",
      });
    }
    if (application.beta_invite_sent_at && application.invite_code_id) {
      const existingInvite = await getInviteCodeById(application.invite_code_id);
      return jsonOk(request, {
        ok: true,
        already: true,
        invite_code: existingInvite?.code ?? null,
        checkout_url: existingInvite
          ? `${ESI_EMAIL.siteUrl.replace(/\/$/, "")}${buildCheckoutPath({ invite: existingInvite.code })}`
          : null,
      });
    }
    if (!isResendConfigured()) {
      return jsonError(request, 503, {
        code: "email_not_configured",
        message: "Email not configured",
      });
    }

    let requestId = application.beta_request_id;
    if (!requestId) {
      const inserted = await insertBetaCodeRequest({
        email: application.email,
        name: application.name,
        userId: null,
      });
      if (!inserted.ok && inserted.reason !== "duplicate") {
        return jsonError(request, 502, {
          code: "beta_request_failed",
          message: inserted.detail ?? "Could not create beta request",
        });
      }
      const adminDb = createSupabaseServiceRoleClient();
      const { data: reqRow } = await adminDb!
        .from("beta_code_requests")
        .select("id, status, invite_code_id")
        .eq("email", application.email.toLowerCase())
        .maybeSingle();
      requestId = reqRow?.id ? String(reqRow.id) : null;
      if (!requestId) {
        return jsonError(request, 502, {
          code: "beta_request_missing",
          message: "Could not locate beta request row",
        });
      }

      if (reqRow?.status === "accepted" && reqRow.invite_code_id) {
        const invite = await getInviteCodeById(String(reqRow.invite_code_id));
        await linkCareersBetaInvite({
          applicationId: id,
          betaRequestId: requestId,
          inviteCodeId: String(reqRow.invite_code_id),
        });
        if (invite) {
          await sendBetaInviteEmail({ to: application.email, inviteCode: invite.code });
        }
        return jsonOk(request, {
          ok: true,
          invite_code: invite?.code ?? null,
          checkout_url: invite
            ? `${ESI_EMAIL.siteUrl.replace(/\/$/, "")}${buildCheckoutPath({ invite: invite.code })}`
            : null,
        });
      }
    }

    const betaRequest = await getBetaCodeRequestById(requestId!);
    if (!betaRequest) {
      return jsonError(request, 404, {
        code: "beta_request_missing",
        message: "Beta request not found",
      });
    }

    // Sign-first: do not issue invite code until agreement is signed.
    if (betaRequest.status !== "signed" && betaRequest.status !== "accepted") {
      const ready = await ensureBetaAgreementSignReady({
        email: application.email,
        name: application.name,
      });
      if (!ready.ok) {
        return jsonError(request, 502, {
          code: ready.reason,
          message: ready.detail ?? "Could not prepare agreement sign link",
        });
      }
      const signUrl = betaAgreementSignUrl(ready.signToken);
      const emailResult = await sendBetaAgreementEmail({
        to: application.email,
        name: application.name,
        signUrl,
      });
      if (!emailResult.ok) {
        return jsonError(request, 502, {
          code: "email_send_failed",
          message: "Could not send Beta Program Agreement",
          details: emailResult.detail,
        });
      }
      const adminDb = createSupabaseServiceRoleClient();
      if (adminDb) {
        await adminDb
          .from("careers_applications")
          .update({
            beta_request_id: ready.request.id,
            updated_at: new Date().toISOString(),
          })
          .eq("id", id);
      }
      return jsonOk(request, {
        ok: true,
        agreement_sent: true,
        sign_url: signUrl,
        request_id: ready.request.id,
        message:
          "Agreement emailed. After they sign, run Issue beta again (or Accept in beta inbox) to send the invite code.",
      });
    }

    const accepted = await acceptRequestWithInviteCode({
      requestId: requestId!,
      adminUserId: admin.id,
    });
    if (!accepted.ok) {
      return jsonError(request, accepted.reason === "no_codes" ? 409 : 502, {
        code: accepted.reason,
        message:
          accepted.reason === "no_codes"
            ? "No unused invite codes left in the pool"
            : accepted.detail ?? "Could not assign invite code",
      });
    }

    await linkCareersBetaInvite({
      applicationId: id,
      betaRequestId: requestId!,
      inviteCodeId: accepted.invite.id,
    });

    const inviteEmail = await sendBetaInviteEmail({
      to: application.email,
      inviteCode: accepted.invite.code,
    });

    const checkout = `${ESI_EMAIL.siteUrl.replace(/\/$/, "")}${buildCheckoutPath({
      invite: accepted.invite.code,
    })}`;

    return jsonOk(request, {
      ok: true,
      invite_code: accepted.invite.code,
      checkout_url: checkout,
      email_sent: inviteEmail.ok,
    });
  }

  return jsonError(request, 400, { code: "invalid_action", message: "Unknown action" });
}
