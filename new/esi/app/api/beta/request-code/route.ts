import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { env } from "@/config/env";
import {
  insertBetaCodeRequest,
  markBetaCodeRequestComms,
} from "@/lib/db/beta-code-requests";
import { getIntroBookingById } from "@/lib/db/beta-intro-bookings";
import { sendBetaApplicationNotify } from "@/lib/email/send-beta-application-notify";
import { sendJoinBetaZoomInvite } from "@/lib/email/send-join-beta-zoom-invite";
import { isResendConfigured } from "@/lib/email/resend";
import { hostDisplayName } from "@/lib/scheduling/beta-intro-config";
import { sendBetaZoomReminderSms } from "@/lib/sms/send-sms";

import { toE164 } from "@/lib/sms/send-sms";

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
    name?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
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

  const bookingId = body.bookingId?.trim();
  if (!bookingId) {
    return jsonError(request, 400, {
      code: "intro_call_required",
      message: "Book your intro call before sending your application",
    });
  }

  const booking = await getIntroBookingById(bookingId);
  if (!booking || booking.status !== "confirmed") {
    return jsonError(request, 400, {
      code: "invalid_booking",
      message: "Intro call booking not found pick a time again",
    });
  }

  if (booking.applicant_email.toLowerCase() !== email) {
    return jsonError(request, 400, {
      code: "booking_email_mismatch",
      message: "This intro call booking does not match your email",
    });
  }

  const name =
    body.name?.trim() ||
    email.split("@")[0]?.replace(/[._]/g, " ") ||
    "there";

  const result = await insertBetaCodeRequest({
    email,
    userId: user?.id,
    phone,
    introCallBookedAt: booking.starts_at,
    introBookingId: booking.id,
    introHostEmail: booking.host_email,
  });

  if (!result.ok) {
    if (result.reason === "duplicate") {
      // Still send Zoom/SMS if they re-submit after booking.
      let zoomInviteSent = false;
      let smsSent = false;
      if (isResendConfigured()) {
        const zoom = await sendJoinBetaZoomInvite({
          name,
          email,
          phone,
          kickoffStartsAt: booking.starts_at,
          kickoffEndsAt: booking.ends_at,
          bookingId: booking.id,
        });
        zoomInviteSent = zoom.ok;
      }
      const sms = await sendBetaZoomReminderSms({
        to: phone,
        kickoffLabel: formatKickoff(booking.starts_at),
      });
      smsSent = sms.ok;
      await markBetaCodeRequestComms(email, {
        zoomInviteSent,
        smsReminderSent: smsSent,
      });
      return jsonOk(request, {
        ok: true,
        already_registered: true,
        zoom_invite_sent: zoomInviteSent,
        sms_sent: smsSent,
      });
    }
    return jsonError(request, 503, {
      code: "not_configured",
      message: "Beta requests are not configured yet add SUPABASE_SERVICE_ROLE_KEY on the server",
    });
  }

  const notify = await sendBetaApplicationNotify({
    applicantEmail: email,
    introCallBookedAt: booking.starts_at,
    introHostEmail: booking.host_email,
    introHostName: hostDisplayName(booking.host_email),
    phone,
  });

  let zoomInviteSent = false;
  let smsSent = false;
  if (isResendConfigured()) {
    const zoom = await sendJoinBetaZoomInvite({
      name,
      email,
      phone,
      kickoffStartsAt: booking.starts_at,
      kickoffEndsAt: booking.ends_at,
      bookingId: booking.id,
    });
    zoomInviteSent = zoom.ok;
  }
  const sms = await sendBetaZoomReminderSms({
    to: phone,
    kickoffLabel: formatKickoff(booking.starts_at),
  });
  smsSent = sms.ok;
  await markBetaCodeRequestComms(email, {
    zoomInviteSent,
    smsReminderSent: smsSent,
  });

  return jsonOk(request, {
    ok: true,
    admin_notified: notify.ok,
    zoom_invite_sent: zoomInviteSent,
    sms_sent: smsSent,
  });
}
