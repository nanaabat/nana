import { jsonError, jsonOk } from "@/lib/api/http-error";
import { createIntroBooking } from "@/lib/db/beta-intro-bookings";
import {
  attachCareersInterviewBooking,
  getCareersApplicationById,
} from "@/lib/db/careers-applications";
import { sendCareersInterviewInvite } from "@/lib/email/send-careers-application-received";
import { sendBetaIntroBookingNotify } from "@/lib/email/send-beta-intro-booking-notify";
import { isResendConfigured } from "@/lib/email/resend";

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

  if (application.interview_booking_id) {
    return jsonError(request, 409, {
      code: "already_booked",
      message: "An interview is already booked for this application",
    });
  }

  const booked = await createIntroBooking({
    applicantEmail: email,
    startsAt,
    bookingKind: "careers_interview",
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

    const admin = await sendBetaIntroBookingNotify({
      applicantEmail: application.email,
      startsAt: booked.booking.starts_at,
      endsAt: booked.booking.ends_at,
      hostEmail: booked.booking.host_email,
      bookingId: booked.booking.id,
      kindLabel: "Careers interview",
    });
    adminNotified = admin.ok;
    if (!admin.ok) {
      console.error("[careers-interview-book] admin notify failed", admin.reason);
    }
  }

  return jsonOk(request, {
    ok: true,
    bookingId: booked.booking.id,
    startsAt: booked.booking.starts_at,
    endsAt: booked.booking.ends_at,
    invite_sent: inviteSent,
    admin_notified: adminNotified,
  });
}
