import { after } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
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
import { hostDisplayName } from "@/lib/scheduling/beta-intro-config";
import { sendBetaZoomReminderSms, toE164 } from "@/lib/sms/send-sms";
import { env } from "@/config/env";

/** Vercel / Node: enough headroom for DB + hold confirm; mail runs via after(). */
export const maxDuration = 60;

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

async function sendJoinWarmNotifications(params: {
  warmJoinId: string | null;
  name: string;
  email: string;
  phone: string;
  role: JoinBetaRole;
  booking: {
    id: string;
    starts_at: string;
    ends_at: string;
    host_email: string;
  };
  testWindows: TestWindow[];
  cadSoftwares: string[];
  versioningTools: string[];
  toolsOther: string | null;
  codeRequestQueued: boolean;
}): Promise<void> {
  const {
    warmJoinId,
    name,
    email,
    phone,
    role,
    booking,
    testWindows,
    cadSoftwares,
    versioningTools,
    toolsOther,
    codeRequestQueued,
  } = params;

  let commitmentSent = false;
  let adminNotified = false;
  let zoomInviteSent = false;
  let smsSent = false;

  try {
    const onboarding = await sendApplicantOnboardingEmails({
      name,
      email,
      phone,
      kickoffStartsAt: booking.starts_at,
      kickoffEndsAt: booking.ends_at,
      bookingId: booking.id,
    });
    zoomInviteSent = onboarding.zoomInviteSent;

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
    smsSent = sms.ok;

    if (role === "beta" && isResendConfigured() && codeRequestQueued) {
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

    if (role !== "beta" && warmJoinId && isResendConfigured()) {
      const admin = await sendJoinBetaAdminNotify({
        name,
        email,
        phone,
        role,
        kickoffStartsAt: booking.starts_at,
        testWindows: [],
        joinId: warmJoinId,
      });
      adminNotified = admin.ok;
    }

    if (warmJoinId) {
      await markWarmJoinEmailsSent(warmJoinId, {
        commitmentSent,
        adminNotified,
        zoomInviteSent,
        smsReminderSent: smsSent,
      });
    }
  } catch (err) {
    console.error("[join-warm] background notify failed", err);
  }
}

export async function POST(request: Request) {
  try {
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
    if (
      !assertPublicIntakeRateLimit({
        request,
        email,
        kind: "beta-join-warm",
      })
    ) {
      return jsonError(request, 429, {
        code: "rate_limited",
        message: "Too many submissions. Wait a minute and try again.",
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
      bookingKind: role === "head_lead" ? "head_lead_screen" : "intro",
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

    // Persist first so admin inbox cannot miss the row if mail fails.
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

    if (!inserted.ok) {
      if (inserted.reason === "not_configured") {
        return jsonError(request, 503, {
          code: "not_configured",
          message: "Join is not configured yet. Please try again later.",
        });
      }
      if (role !== "beta") {
        console.error("[join-warm] warm join insert failed", inserted.detail);
        return jsonError(request, 502, {
          code: "db_error",
          message: "Could not save your application. Pick your time again if needed, then retry.",
        });
      }
      console.error(
        "[join-warm] warm join insert failed; continuing with beta code request",
        inserted.detail,
      );
    }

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
        if (codeReq.reason === "duplicate") {
          return jsonError(request, 409, {
            code: "already_accepted",
            message:
              "This email already has an accepted beta invite. Use your invite code at https://tryesi.com/checkout",
          });
        }
        console.error(
          "[join-warm] beta code request failed",
          codeReq.reason,
          codeReq.detail,
        );
        return jsonError(request, 502, {
          code: "db_error",
          message: "Could not save your application. Pick your time again if needed, then retry.",
        });
      }
    }

    const warmJoinId = inserted.ok ? inserted.id : null;

    // Return success as soon as DB writes land. Emails/SMS must not block the
    // browser: sequential Resend/Twilio calls were causing gateway timeouts
    // that surfaced as "Network error" on the client.
    after(() =>
      sendJoinWarmNotifications({
        warmJoinId,
        name,
        email,
        phone,
        role,
        booking: {
          id: booking.id,
          starts_at: booking.starts_at,
          ends_at: booking.ends_at,
          host_email: booking.host_email,
        },
        testWindows,
        cadSoftwares,
        versioningTools,
        toolsOther,
        codeRequestQueued,
      }),
    );

    return jsonOk(request, {
      ok: true,
      id: warmJoinId,
      notifications_queued: true,
      code_request_queued: codeRequestQueued,
    });
  } catch (err) {
    console.error("[join-warm] unhandled", err);
    return jsonError(request, 500, {
      code: "server_error",
      message: "Something went wrong submitting your application. Please try again.",
    });
  }
}
