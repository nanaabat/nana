import { jsonError, jsonOk } from "@/lib/api/http-error";
import { cancelIntroBooking, createIntroBooking } from "@/lib/db/beta-intro-bookings";
import { sendBetaIntroBookingNotify } from "@/lib/email/send-beta-intro-booking-notify";
import { isBetaIntroSchedulerConfigured } from "@/lib/scheduling/beta-intro-config";

export async function POST(request: Request) {
  let body: { email?: string; startsAt?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const email = body.email?.trim().toLowerCase();
  const startsAt = body.startsAt?.trim();
  if (!email) {
    return jsonError(request, 400, { code: "email_required", message: "Email is required" });
  }
  if (!startsAt) {
    return jsonError(request, 400, { code: "slot_required", message: "Pick a time slot" });
  }

  if (!isBetaIntroSchedulerConfigured()) {
    return jsonError(request, 503, {
      code: "not_configured",
      message: "Intro call scheduling is not configured yet",
    });
  }

  const result = await createIntroBooking({ applicantEmail: email, startsAt });
  if (!result.ok) {
    if (result.reason === "slot_unavailable") {
      return jsonError(request, 409, {
        code: "slot_unavailable",
        message: "That time was just taken pick another slot",
      });
    }
    if (result.reason === "invalid_slot") {
      return jsonError(request, 400, { code: "invalid_slot", message: "Invalid time slot" });
    }
    return jsonError(request, 503, {
      code: "not_configured",
      message: "Booking is not available on this server yet",
    });
  }

  // Notify admin as soon as the slot is held (do not wait for full application submit).
  void sendBetaIntroBookingNotify({
    applicantEmail: result.booking.applicant_email,
    startsAt: result.booking.starts_at,
    endsAt: result.booking.ends_at,
    hostEmail: result.booking.host_email,
    bookingId: result.booking.id,
  }).catch(() => undefined);

  return jsonOk(request, {
    booking: {
      id: result.booking.id,
      startsAt: result.booking.starts_at,
      endsAt: result.booking.ends_at,
      hostEmail: result.booking.host_email,
    },
  });
}

export async function DELETE(request: Request) {
  let body: { bookingId?: string; email?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const bookingId = body.bookingId?.trim();
  const email = body.email?.trim().toLowerCase();
  if (!bookingId || !email) {
    return jsonError(request, 400, { code: "invalid_request", message: "bookingId and email required" });
  }

  const result = await cancelIntroBooking({ bookingId, applicantEmail: email });
  if (!result.ok) {
    if (result.reason === "not_found") {
      return jsonError(request, 404, { code: "not_found", message: "Booking not found" });
    }
    return jsonError(request, 503, {
      code: "not_configured",
      message: "Booking is not available on this server yet",
    });
  }

  return jsonOk(request, { ok: true });
}
