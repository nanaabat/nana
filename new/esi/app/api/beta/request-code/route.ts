import { after } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { env } from "@/config/env";
import { resolveMarketingAppOrigin } from "@/lib/config/public-hosts";
import {
  formatToolLabels,
  labelForCadId,
  labelForVersioningId,
  sanitizeCadSoftwares,
  sanitizeVersioningTools,
} from "@/lib/beta/design-tools";
import { parseTestWindows } from "@/lib/beta/join-beta-program";
import {
  insertBetaCodeRequest,
  markBetaCodeRequestComms,
} from "@/lib/db/beta-code-requests";
import { confirmIntroBookingOnSubmit } from "@/lib/db/beta-intro-bookings";
import { insertBetaWarmJoin } from "@/lib/db/beta-warm-joins";
import { sendBetaApplicationNotify } from "@/lib/email/send-beta-application-notify";
import { sendApplicantOnboardingEmails } from "@/lib/email/send-applicant-onboarding";
import { isResendConfigured } from "@/lib/email/resend";
import { hostDisplayName } from "@/lib/scheduling/beta-intro-config";
import { sendBetaZoomReminderSms, toE164 } from "@/lib/sms/send-sms";
import {
  sendJoinBetaAdminNotify,
  sendJoinBetaCommitmentEmail,
} from "@/lib/email/send-join-beta-commitment";

export const maxDuration = 60;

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

async function sendRequestCodeNotifications(params: {
  name: string;
  email: string;
  phone: string;
  booking: {
    id: string;
    starts_at: string;
    ends_at: string;
    host_email: string;
  };
  cadSoftwares: string[];
  versioningTools: string[];
  toolsOther: string | null;
  testWindows: ReturnType<typeof parseTestWindows>;
  warmJoinId: string | null;
}): Promise<void> {
  const {
    name,
    email,
    phone,
    booking,
    cadSoftwares,
    versioningTools,
    toolsOther,
    testWindows,
    warmJoinId,
  } = params;
  try {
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

    if (isResendConfigured()) {
      await sendJoinBetaCommitmentEmail({
        name,
        email,
        phone,
        role: "beta",
        kickoffStartsAt: booking.starts_at,
        testWindows,
      });
      if (warmJoinId) {
        await sendJoinBetaAdminNotify({
          name,
          email,
          phone,
          role: "beta",
          kickoffStartsAt: booking.starts_at,
          testWindows,
          joinId: warmJoinId,
        });
      }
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

    await markBetaCodeRequestComms(email, {
      zoomInviteSent: onboarding.zoomInviteSent,
      smsReminderSent: sms.ok,
    });
  } catch (err) {
    console.error("[request-code] background notify failed", err);
  }
}

export async function POST(request: Request) {
  try {
    let body: {
      email?: string;
      phone?: string;
      bookingId?: string;
      startsAt?: string;
      name?: string;
      cadSoftwares?: unknown;
      versioningTools?: unknown;
      toolsOther?: string;
      testWindows?: unknown;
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
    if (
      !assertPublicIntakeRateLimit({
        request,
        email,
        kind: "beta-request-code",
        ipMaxPerMinute: 8,
        emailMaxPerMinute: 3,
      })
    ) {
      return jsonError(request, 429, {
        code: "rate_limited",
        message: "Too many applications from this network. Try again shortly.",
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
    const testWindows = parseTestWindows(body.testWindows);
    if (testWindows.length < 1) {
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

    const warm = await insertBetaWarmJoin({
      name,
      email,
      phone,
      role: "beta",
      introBookingId: booking.id,
      kickoffStartsAt: booking.starts_at,
      kickoffEndsAt: booking.ends_at,
      testWindows,
      cadSoftwares,
      versioningTools,
      toolsOther,
    });
    const warmJoinId = warm.ok ? warm.id : null;
    if (!warm.ok) {
      console.error("[request-code] warm join insert failed", warm.detail ?? warm.reason);
    }

    // Persist application before outbound mail so admin inbox cannot miss the row.
    const result = await insertBetaCodeRequest({
      email,
      name,
      userId: user?.id,
      phone,
      introCallBookedAt: booking.starts_at,
      introBookingId: booking.id,
      introHostEmail: booking.host_email,
      warmJoinId,
      cadSoftwares,
      versioningTools,
      toolsOther,
    });

    const isDuplicate = Boolean(result.ok && "updated" in result && result.updated);
    if (!result.ok && result.reason === "not_configured") {
      return jsonError(request, 503, {
        code: "not_configured",
        message: "Beta requests are not configured yet add SUPABASE_SERVICE_ROLE_KEY on the server",
      });
    }
    if (!result.ok && result.reason === "duplicate") {
      return jsonError(request, 409, {
        code: "already_accepted",
        message:
          `This email already has an accepted beta invite. Use your invite code at ${resolveMarketingAppOrigin(env.NEXT_PUBLIC_APP_URL)}/checkout`,
      });
    }
    if (!result.ok) {
      console.error("[request-code] beta code request insert failed", result.detail);
      return jsonError(request, 502, {
        code: "db_error",
        message: "Could not save your application. Pick your time again if needed, then retry.",
      });
    }

    after(() =>
      sendRequestCodeNotifications({
        name,
        email,
        phone,
        booking: {
          id: booking.id,
          starts_at: booking.starts_at,
          ends_at: booking.ends_at,
          host_email: booking.host_email,
        },
        cadSoftwares,
        versioningTools,
        toolsOther,
        testWindows,
        warmJoinId,
      }),
    );

    return jsonOk(request, {
      ok: true,
      already_registered: isDuplicate,
      notifications_queued: true,
      code_request_queued: true,
    });
  } catch (err) {
    console.error("[request-code] unhandled", err);
    return jsonError(request, 500, {
      code: "server_error",
      message: "Something went wrong submitting your application. Please try again.",
    });
  }
}
