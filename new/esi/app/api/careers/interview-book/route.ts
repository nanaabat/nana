import { jsonError, jsonOk } from "@/lib/api/http-error";
import { createIntroBooking } from "@/lib/db/beta-intro-bookings";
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
import { getCareersInterviewDurationMinutes } from "@/lib/scheduling/careers-interview";

export async function POST(request: Request) {
  let body: { applicationId?: string; startsAt?: string; email?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const applicationId = body.applicationId?.trim() ?? "";
  const startsAt = body.startsAt?.trim() ?? "";
  const email = (body.email?.trim() ?? "").toLowerCase();

  if (!applicationId || !startsAt || !email) {
    return jsonError(request, 400, {
      code: "missing_fields",
      message: "applicationId, email, and startsAt are required",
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
      // Migration may not be applied yet — still allow legacy single booking.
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

  const booked = await createIntroBooking({
    applicantEmail: email,
    startsAt,
    bookingKind: "careers_interview",
    durationMinutes,
  });

  if (!booked.ok) {
    return jsonError(request, booked.reason === "not_configured" ? 503 : 409, {
      code: booked.reason,
      message:
        booked.reason === "slot_unavailable"
          ? "That time was just taken. Pick another slot."
          : "Interview scheduling is not configured yet",
    });
  }

  await attachCareersInterviewBooking({
    applicationId,
    bookingId: booked.booking.id,
    roundId,
    roundNumber,
  });

  let inviteSent = false;
  let adminNotified = false;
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
    if (!invite.ok) {
      console.error("[careers-interview-book] invite failed", invite.reason, invite.detail);
    }

    const adminNotify = await sendBetaIntroBookingNotify({
      applicantEmail: application.email,
      startsAt: booked.booking.starts_at,
      endsAt: booked.booking.ends_at,
      hostEmail: booked.booking.host_email,
      bookingId: booked.booking.id,
      kindLabel: `Careers interview · round ${roundNumber}`,
    });
    adminNotified = adminNotify.ok;
    if (!adminNotify.ok) {
      console.error("[careers-interview-book] admin notify failed", adminNotify.reason);
    }
  }

  return jsonOk(request, {
    ok: true,
    bookingId: booked.booking.id,
    roundId,
    roundNumber,
    durationMinutes,
    startsAt: booked.booking.starts_at,
    endsAt: booked.booking.ends_at,
    inviteSent,
    adminNotified,
  });
}
