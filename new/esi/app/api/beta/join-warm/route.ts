import { jsonError, jsonOk } from "@/lib/api/http-error";
import type { JoinBetaRole, TestWindow } from "@/lib/beta/join-beta-program";
import {
  formatToolLabels,
  labelForCadId,
  labelForVersioningId,
  sanitizeCadSoftwares,
  sanitizeVersioningTools,
} from "@/lib/beta/design-tools";
import { insertBetaCodeRequest } from "@/lib/db/beta-code-requests";
import { confirmIntroBookingOnSubmit } from "@/lib/db/beta-intro-bookings";
import { insertBetaWarmJoin, markWarmJoinEmailsSent } from "@/lib/db/beta-warm-joins";
import { isResendConfigured } from "@/lib/email/resend";
import {
  sendJoinBetaAdminNotify,
  sendJoinBetaCommitmentEmail,
} from "@/lib/email/send-join-beta-commitment";
import { sendApplicantOnboardingEmails } from "@/lib/email/send-applicant-onboarding";
import { sendBetaApplicationNotify } from "@/lib/email/send-beta-application-notify";
import { sendBetaIntroBookingNotify } from "@/lib/email/send-beta-intro-booking-notify";
import { hostDisplayName } from "@/lib/scheduling/beta-intro-config";
import { sendBetaZoomReminderSms, toE164 } from "@/lib/sms/send-sms";
import { env } from "@/config/env";

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/** Keep E.164 from country picker. */
function normalizePhone(value: string): string {
  return toE164(value)?.slice(0, 32) ?? "";
}

function isValidPhone(value: string): boolean {
  return toE164(value) != null;
}

function parseTestWindows(raw: unknown): TestWindow[] {
  if (!Array.isArray(raw)) return [];
  const out: TestWindow[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const weekday = Number((item as { weekday?: unknown }).weekday);
    const hour = Number((item as { hour?: unknown }).hour);
    if (!Number.isInteger(weekday) || weekday < 1 || weekday > 5) continue;
    if (!Number.isInteger(hour) || hour < 9 || hour > 20) continue;
    out.push({ weekday, hour });
  }
  return out;
}

export async function POST(request: Request) {
  let body: {
    name?: string;
    email?: string;
    phone?: string;
    role?: string;
    bookingId?: string;
    startsAt?: string;
    testWindows?: unknown;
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
  const email = (body.email?.trim() ?? "").toLowerCase();
  const phone = normalizePhone(body.phone ?? "");
  const role = body.role?.trim() as JoinBetaRole | undefined;
  const bookingId = body.bookingId?.trim() ?? "";
  const startsAt = body.startsAt?.trim() ?? "";
  const testWindows = parseTestWindows(body.testWindows);
  const cadSoftwares = sanitizeCadSoftwares(body.cadSoftwares);
  const versioningTools = sanitizeVersioningTools(body.versioningTools);
  const toolsOther = body.toolsOther?.trim().slice(0, 500) || null;

  if (!name || !isValidEmail(email)) {
    return jsonError(request, 400, {
      code: "invalid_contact",
      message: "Name and a valid email are required",
    });
  }
  if (!isValidPhone(phone)) {
    return jsonError(request, 400, {
      code: "phone_required",
      message: "Enter a mobile number so we can send Zoom reminders",
    });
  }
  if (role !== "beta" && role !== "head_lead") {
    return jsonError(request, 400, {
      code: "invalid_role",
      message: "Choose beta member or Paid Head Beta Lead",
    });
  }
  if (!bookingId && !startsAt) {
    return jsonError(request, 400, {
      code: "kickoff_required",
      message: "Pick your one-hour kickoff first",
    });
  }
  if (!cadSoftwares.length) {
    return jsonError(request, 400, {
      code: "cad_required",
      message: "Select at least one CAD or design app you use",
    });
  }
  if (!versioningTools.length) {
    return jsonError(request, 400, {
      code: "versioning_required",
      message: "Select how you version or sync files today",
    });
  }
  if (role === "beta" && testWindows.length < 1) {
    return jsonError(request, 400, {
      code: "test_windows_required",
      message: "Pick at least one weekly test hour",
    });
  }

  const booked = await confirmIntroBookingOnSubmit({
    applicantEmail: email,
    bookingId: bookingId || null,
    startsAt: startsAt || null,
  });
  if (!booked.ok) {
    if (booked.reason === "slot_unavailable") {
      return jsonError(request, 409, {
        code: "slot_unavailable",
        message: "That kickoff time was just taken. Pick another slot and submit again.",
      });
    }
    if (booked.reason === "booking_email_mismatch") {
      return jsonError(request, 400, {
        code: "booking_email_mismatch",
        message: "This kickoff booking does not match your email",
      });
    }
    if (booked.reason === "not_configured") {
      return jsonError(request, 503, {
        code: "not_configured",
        message: "Join is not configured yet. Please try again later.",
      });
    }
    return jsonError(request, 400, {
      code: "invalid_booking",
      message: "Kickoff booking not found. Pick a time again.",
    });
  }
  const booking = booked.booking;

  // Applicant emails first — never lose Zoom/thank-you because a later DB write fails.
  let commitmentSent = false;
  const onboarding = await sendApplicantOnboardingEmails({
    name,
    email,
    phone,
    kickoffStartsAt: booking.starts_at,
    kickoffEndsAt: booking.ends_at,
    bookingId: booking.id,
  });
  const receivedSent = onboarding.receivedSent;
  const zoomInviteSent = onboarding.zoomInviteSent;

  if (isResendConfigured()) {
    const commitment = await sendJoinBetaCommitmentEmail({
      name,
      email,
      phone,
      role,
      kickoffStartsAt: booking.starts_at,
      testWindows: role === "beta" ? testWindows : [],
    });
    commitmentSent = commitment.ok;
  }

  const kickoffLabel = new Date(booking.starts_at).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York",
  });
  const sms = await sendBetaZoomReminderSms({
    to: phone,
    kickoffLabel,
  });
  const smsSent = sms.ok;

  // Admin: meeting scheduled (image 1) — always on successful submit.
  void sendBetaIntroBookingNotify({
    applicantEmail: booking.applicant_email,
    startsAt: booking.starts_at,
    endsAt: booking.ends_at,
    hostEmail: booking.host_email,
    bookingId: booking.id,
    kindLabel: role === "beta" ? "Beta kickoff" : "Warm join kickoff",
  }).catch(() => undefined);

  const inserted = await insertBetaWarmJoin({
    name,
    email,
    phone,
    role,
    introBookingId: booking.id,
    kickoffStartsAt: booking.starts_at,
    kickoffEndsAt: booking.ends_at,
    testWindows: role === "beta" ? testWindows : [],
    cadSoftwares,
    versioningTools,
    toolsOther,
  });

  // Beta applications must still succeed for the applicant even if warm-join table is behind.
  // Head Lead path still requires the warm join row.
  if (!inserted.ok) {
    if (inserted.reason === "not_configured") {
      return jsonError(request, 503, {
        code: "not_configured",
        message: "Join is not configured yet. Please try again later.",
      });
    }
    if (role !== "beta") {
      // Emails already went out; still report failure so they can contact us if needed.
      console.error("[join-warm] warm join insert failed after emails", inserted.detail);
      return jsonError(request, 502, {
        code: "db_error",
        message: "Could not save your application. Check your email for the Zoom invite, then try again.",
        details: inserted.detail,
      });
    }
    console.error(
      "[join-warm] warm join insert failed; continuing with beta code request",
      inserted.detail,
    );
  }

  let adminNotified = false;
  let codeRequestQueued = false;

  if (role === "beta") {
    const codeReq = await insertBetaCodeRequest({
      email,
      name,
      phone,
      introCallBookedAt: booking.starts_at,
      introBookingId: booking.id,
      introHostEmail: booking.host_email,
      warmJoinId: inserted.ok ? inserted.id : null,
      cadSoftwares,
      versioningTools,
      toolsOther,
    });
    codeRequestQueued =
      codeReq.ok || (!codeReq.ok && codeReq.reason === "duplicate");
    if (!codeRequestQueued && !codeReq.ok) {
      console.error(
        "[join-warm] beta code request failed after emails",
        codeReq.reason,
        codeReq.detail,
      );
    } else if (isResendConfigured() && codeReq.ok) {
      // Notify admin inbox path (CAD lane) on new + refreshed applications.
      await sendBetaApplicationNotify({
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
    }
  }

  if (inserted.ok && isResendConfigured()) {
    const admin = await sendJoinBetaAdminNotify({
      name,
      email,
      phone,
      role,
      kickoffStartsAt: booking.starts_at,
      testWindows: role === "beta" ? testWindows : [],
      joinId: inserted.id,
    });
    adminNotified = admin.ok;
  }

  if (inserted.ok) {
    await markWarmJoinEmailsSent(inserted.id, {
      commitmentSent,
      adminNotified,
      zoomInviteSent,
      smsReminderSent: smsSent,
    });
  }

  // Applicant got (or we attempted) their emails — treat as success even if inbox queue lagged.
  return jsonOk(request, {
    ok: true,
    id: inserted.ok ? inserted.id : null,
    commitment_sent: commitmentSent,
    received_email_sent: receivedSent,
    zoom_invite_sent: zoomInviteSent,
    sms_sent: smsSent,
    admin_notified: adminNotified,
    code_request_queued: codeRequestQueued,
  });
}
