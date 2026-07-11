import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { env } from "@/config/env";
import {
  formatToolLabels,
  labelForCadId,
  labelForVersioningId,
  sanitizeCadSoftwares,
  sanitizeVersioningTools,
} from "@/lib/beta/design-tools";
import {
  insertBetaCodeRequest,
  markBetaCodeRequestComms,
} from "@/lib/db/beta-code-requests";
import { confirmIntroBookingOnSubmit } from "@/lib/db/beta-intro-bookings";
import { sendBetaApplicationNotify } from "@/lib/email/send-beta-application-notify";
import { sendApplicantOnboardingEmails } from "@/lib/email/send-applicant-onboarding";
import { sendBetaIntroBookingNotify } from "@/lib/email/send-beta-intro-booking-notify";
import { isResendConfigured } from "@/lib/email/resend";
import { hostDisplayName } from "@/lib/scheduling/beta-intro-config";
import { sendBetaZoomReminderSms, toE164 } from "@/lib/sms/send-sms";

function normalizePhone(value: string): string {
  return toE164(value)?.slice(0, 32) ?? "";
}

function isValidPhone(value: string): boolean {
  return toE164(value) != null;
}

function formatKickoff(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York",
  });
}

export async function POST(request: Request) {
  let body: {
    email?: string;
    phone?: string;
    bookingId?: string;
    startsAt?: string;
    name?: string;
    cadSoftwares?: unknown;
    versioningTools?: unknown;
    toolsOther?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const name = body.name?.trim() ?? "";
  if (!name) {
    return jsonError(request, 400, {
      code: "name_required",
      message: "Name is required",
    });
  }

  const user = await getCurrentUser();
  const email = (body.email?.trim() || user?.email || "").toLowerCase();
  if (!email) {
    return jsonError(request, 400, {
      code: "email_required",
      message: "Email is required",
    });
  }

  const phone = normalizePhone(body.phone ?? "");
  if (!isValidPhone(phone)) {
    return jsonError(request, 400, {
      code: "phone_required",
      message: "Enter a mobile number for Zoom reminders",
    });
  }

  const bookingId = body.bookingId?.trim() ?? "";
  const startsAt = body.startsAt?.trim() ?? "";
  if (!bookingId && !startsAt) {
    return jsonError(request, 400, {
      code: "intro_call_required",
      message: "Pick your intro call before sending your application",
    });
  }

  const cadSoftwares = sanitizeCadSoftwares(body.cadSoftwares);
  if (!cadSoftwares.length) {
    return jsonError(request, 400, {
      code: "cad_required",
      message: "Select at least one CAD or design app you use",
    });
  }

  const versioningTools = sanitizeVersioningTools(body.versioningTools);
  if (!versioningTools.length) {
    return jsonError(request, 400, {
      code: "versioning_required",
      message: "Select how you version or sync files today",
    });
  }

  const toolsOther = body.toolsOther?.trim().slice(0, 500) || null;

  const booked = await confirmIntroBookingOnSubmit({
    applicantEmail: email,
    bookingId: bookingId || null,
    startsAt: startsAt || null,
  });
  if (!booked.ok) {
    if (booked.reason === "slot_unavailable") {
      return jsonError(request, 409, {
        code: "slot_unavailable",
        message: "That intro time was just taken. Pick another slot and submit again.",
      });
    }
    if (booked.reason === "booking_email_mismatch") {
      return jsonError(request, 400, {
        code: "booking_email_mismatch",
        message: "This intro call booking does not match your email",
      });
    }
    if (booked.reason === "not_configured") {
      return jsonError(request, 503, {
        code: "not_configured",
        message: "Beta requests are not configured yet add SUPABASE_SERVICE_ROLE_KEY on the server",
      });
    }
    return jsonError(request, 400, {
      code: "invalid_booking",
      message: "Intro call booking not found pick a time again",
    });
  }
  const booking = booked.booking;

  // Applicant emails first so a DB write failure never blocks Zoom/thank-you.
  const onboarding = await sendApplicantOnboardingEmails({
    name,
    email,
    phone,
    kickoffStartsAt: booking.starts_at,
    kickoffEndsAt: booking.ends_at,
    bookingId: booking.id,
  });

  const sms = await sendBetaZoomReminderSms({
    to: phone,
    kickoffLabel: formatKickoff(booking.starts_at),
  });

  if (booked.created) {
    void sendBetaIntroBookingNotify({
      applicantEmail: booking.applicant_email,
      startsAt: booking.starts_at,
      endsAt: booking.ends_at,
      hostEmail: booking.host_email,
      bookingId: booking.id,
      kindLabel: "Beta intro",
    }).catch(() => undefined);
  }

  const result = await insertBetaCodeRequest({
    email,
    name,
    userId: user?.id,
    phone,
    introCallBookedAt: booking.starts_at,
    introBookingId: booking.id,
    introHostEmail: booking.host_email,
    cadSoftwares,
    versioningTools,
    toolsOther,
  });

  const isDuplicate = !result.ok && result.reason === "duplicate";
  if (!result.ok && !isDuplicate && result.reason === "not_configured") {
    // Emails already attempted — still surface config issue.
    console.error("[request-code] beta requests not configured after emails");
  } else if (!result.ok && !isDuplicate) {
    console.error("[request-code] beta code request insert failed after emails", result.detail);
  }

  let adminNotified = false;
  if (isResendConfigured() && result.ok) {
    const notify = await sendBetaApplicationNotify({
      applicantEmail: email,
      introCallBookedAt: booking.starts_at,
      introHostEmail: booking.host_email,
      introHostName: hostDisplayName(booking.host_email),
      phone,
      cadSoftwares: formatToolLabels(cadSoftwares, labelForCadId),
      cadSoftwareIds: cadSoftwares,
      versioningTools: formatToolLabels(versioningTools, labelForVersioningId),
      toolsOther,
    });
    adminNotified = notify.ok;
  }

  await markBetaCodeRequestComms(email, {
    zoomInviteSent: onboarding.zoomInviteSent,
    smsReminderSent: sms.ok,
  });

  return jsonOk(request, {
    ok: true,
    already_registered: isDuplicate,
    admin_notified: adminNotified,
    received_email_sent: onboarding.receivedSent,
    zoom_invite_sent: onboarding.zoomInviteSent,
    sms_sent: sms.ok,
    code_request_queued: result.ok || isDuplicate,
  });
}
