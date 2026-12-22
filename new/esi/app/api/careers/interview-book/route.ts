import { after } from "next/server";
import { jsonError, jsonOk, getOrCreateRequestId } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { logBookingEvent } from "@/lib/api/log-api-failure";
import { verifyCareersBookToken } from "@/lib/careers/book-token";
import {
  consumeBearerToken,
  isBearerTokenConsumed,
} from "@/lib/security/consumed-bearer";
import {
  attachCareersInterviewBooking,
  createCareersInterviewRound,
  getCareersApplicationById,
  getOpenCareersRound,
  listCareersRoundsForApplication,
} from "@/lib/db/careers-applications";
import { sendCareersInterviewInvite } from "@/lib/email/send-careers-application-received";
import { sendBetaIntroBookingNotify } from "@/lib/email/send-beta-intro-booking-notify";
import { isResendConfigured } from "@/lib/email/resend";
import { isProductionDeployment } from "@/lib/config/deployment-env";
import { getCareersInterviewDurationMinutes } from "@/lib/scheduling/careers-interview";
import { confirmSlotOnSubmit } from "@/lib/scheduling/slot-service";
import { createIntroBooking } from "@/lib/db/beta-intro-bookings";

export const maxDuration = 60;

export const POST = withApiHandler("careers/interview-book", async (request) => {
  let body: {
    applicationId?: string;
    startsAt?: string;
    email?: string;
    bookingId?: string;
    bookToken?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const applicationId = body.applicationId?.trim() ?? "";
  const startsAt = body.startsAt?.trim() ?? "";
  const bookingId = body.bookingId?.trim() ?? "";
  const email = (body.email?.trim() ?? "").toLowerCase();
  const bookToken = body.bookToken?.trim() ?? "";
  const requestId = getOrCreateRequestId(request);

  if (!assertPublicIntakeRateLimit({ request, email, kind: "careers-interview-book" })) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many booking attempts. Try again shortly.",
    });
  }

  if (!applicationId || !email || (!startsAt && !bookingId)) {
    return jsonError(request, 400, {
      code: "missing_fields",
      message: "applicationId, email, and startsAt are required",
    });
  }

  const verified = bookToken ? verifyCareersBookToken(bookToken) : null;
  const tokenOk =
    verified &&
    verified.applicationId === applicationId &&
    verified.email === email;
  // Require signed bookToken in production and whenever signing secrets exist.
  const secretConfigured = Boolean(
    process.env.ESI_ISSUE_FORM_SECRET?.trim() || process.env.ESI_CRON_SECRET?.trim(),
  );
  const requireToken =
    secretConfigured ||
    isProductionDeployment() ||
    process.env.NODE_ENV === "production";
  if (requireToken && !tokenOk) {
    return jsonError(request, 403, {
      code: "invalid_book_token",
      message: "Invalid or missing booking token",
    });
  }

  if (bookToken && tokenOk && (await isBearerTokenConsumed(bookToken))) {
    return jsonError(request, 410, {
      code: "book_token_used",
      message: "This booking link was already used",
    });
  }

  const application = await getCareersApplicationById(applicationId);
  if (!application || application.email.toLowerCase() !== email) {
    return jsonError(request, 404, {
      code: "not_found",
      message: "Application not found",
    });
  }

  if (application.status === "declined" || application.pipeline_stage === "rejected") {
    return jsonError(request, 410, {
      code: "application_closed",
      message: "This application is no longer open",
    });
  }

  if (application.status === "hired" || application.pipeline_stage === "hired") {
    return jsonError(request, 410, {
      code: "already_hired",
      message: "This application is already hired",
    });
  }

  let openRound = await getOpenCareersRound(applicationId);
  let roundId: string | null = openRound?.id ?? null;
  let roundNumber = openRound?.round_number ?? 1;
  let durationMinutes =
    openRound?.duration_minutes || getCareersInterviewDurationMinutes(roundNumber);

  if (!openRound) {
    const rounds = await listCareersRoundsForApplication(applicationId);
    if (rounds.some((r) => r.status === "booked")) {
      return jsonError(request, 409, {
        code: "already_booked",
        message: "An interview is already booked for this application",
      });
    }
    if (application.interview_booking_id && rounds.length === 0) {
      return jsonError(request, 409, {
        code: "already_booked",
        message: "An interview is already booked for this application",
      });
    }
    const nextNumber = (rounds[rounds.length - 1]?.round_number ?? 0) + 1 || 1;
    const created = await createCareersInterviewRound({
      applicationId,
      roundNumber: nextNumber,
      durationMinutes: getCareersInterviewDurationMinutes(nextNumber),
    });
    if (created.ok) {
      openRound = created.round;
      roundId = created.round.id;
      roundNumber = created.round.round_number;
      durationMinutes = created.round.duration_minutes;
    } else {
      roundNumber = 1;
      durationMinutes = getCareersInterviewDurationMinutes(1);
      if (application.interview_booking_id) {
        return jsonError(request, 409, {
          code: "already_booked",
          message: "An interview is already booked for this application",
        });
      }
    }
  }

  if (openRound?.status === "booked" && openRound.booking_id) {
    return jsonError(request, 409, {
      code: "already_booked",
      message: "An interview is already booked for this round",
    });
  }

  let booking: {
    id: string;
    startsAt: string;
    endsAt: string;
    hostEmail: string;
  };

  if (bookingId) {
    const confirmed = await confirmSlotOnSubmit({
      applicantEmail: email,
      bookingId,
      startsAt: startsAt || null,
      bookingKind: "careers_interview",
    });
    if (!confirmed.ok) {
      logBookingEvent({
        route: "careers/interview-book",
        event: "confirm_rejected",
        requestId,
        code: confirmed.reason,
        extra: { applicationId },
      });
      return jsonError(request, confirmed.reason === "not_configured" ? 503 : 409, {
        code: confirmed.reason,
        message:
          confirmed.reason === "slot_unavailable"
            ? "That time was just taken. Pick another slot."
            : "Interview scheduling is not configured yet",
      });
    }
    booking = {
      id: confirmed.booking.id,
      startsAt: confirmed.booking.startsAt,
      endsAt: confirmed.booking.endsAt,
      hostEmail: confirmed.booking.hostEmail,
    };
  } else {
    const created = await createIntroBooking({
      applicantEmail: email,
      startsAt,
      bookingKind: "careers_interview",
      durationMinutes,
    });
    if (!created.ok) {
      logBookingEvent({
        route: "careers/interview-book",
        event: "create_rejected",
        requestId,
        code: created.reason,
        extra: { applicationId },
      });
      return jsonError(request, created.reason === "not_configured" ? 503 : 409, {
        code: created.reason,
        message:
          created.reason === "slot_unavailable"
            ? "That time was just taken. Pick another slot."
            : "Interview scheduling is not configured yet",
      });
    }
    booking = {
      id: created.booking.id,
      startsAt: created.booking.starts_at,
      endsAt: created.booking.ends_at,
      hostEmail: created.booking.host_email,
    };
  }

  await attachCareersInterviewBooking({
    applicationId,
    bookingId: booking.id,
    roundId,
    roundNumber,
  });

  if (bookToken && verified) {
    const consumed = await consumeBearerToken({
      rawToken: bookToken,
      purpose: "careers_interview_book",
      expiresAtUnixSec: verified.exp,
    });
    if (!consumed.ok && consumed.reason === "already_consumed") {
      return jsonError(request, 410, {
        code: "book_token_used",
        message: "This booking link was already used",
      });
    }
  }

  logBookingEvent({
    route: "careers/interview-book",
    event: "booked",
    requestId,
    extra: { applicationId, bookingId: booking.id, roundNumber },
  });

  if (isResendConfigured()) {
    const roundLabel = `Careers interview · round ${roundNumber}`;
    after(async () => {
      try {
        const invite = await sendCareersInterviewInvite({
          name: application.name,
          email: application.email,
          roleTitle: application.role_title,
          startsAt: booking.startsAt,
          endsAt: booking.endsAt,
          bookingId: booking.id,
        });
        if (!invite.ok) {
          console.error("[careers-interview-book] invite failed", invite.reason, invite.detail);
        }

        const adminNotify = await sendBetaIntroBookingNotify({
          applicantEmail: application.email,
          startsAt: booking.startsAt,
          endsAt: booking.endsAt,
          hostEmail: booking.hostEmail,
          bookingId: booking.id,
          kindLabel: roundLabel,
        });
        if (!adminNotify.ok) {
          console.error("[careers-interview-book] admin notify failed", adminNotify.reason);
        }
      } catch (err) {
        console.error("[careers-interview-book] background notify failed", err);
      }
    });
  }

  return jsonOk(request, {
    ok: true,
    bookingId: booking.id,
    roundId,
    roundNumber,
    durationMinutes,
    startsAt: booking.startsAt,
    endsAt: booking.endsAt,
    notifications_queued: true,
  });
});
