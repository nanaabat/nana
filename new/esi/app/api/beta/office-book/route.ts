import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getBetaLoungeUserOrNull } from "@/lib/beta/require-lounge-access";
import { cancelOfficeBooking, createOfficeBooking } from "@/lib/db/beta-intro-bookings";
import { isBetaIntroSchedulerConfigured } from "@/lib/scheduling/beta-intro-config";

export async function POST(request: Request) {
  const user = await getBetaLoungeUserOrNull();
  if (!user?.email) {
    return jsonError(request, 403, {
      code: "beta_required",
      message: "Active beta membership required",
    });
  }

  let body: { startsAt?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const startsAt = body.startsAt?.trim();
  if (!startsAt) {
    return jsonError(request, 400, { code: "slot_required", message: "Pick a time slot" });
  }

  if (!isBetaIntroSchedulerConfigured()) {
    return jsonError(request, 503, {
      code: "not_configured",
      message: "Office hours scheduling is not configured yet",
    });
  }

  const result = await createOfficeBooking({
    memberUserId: user.id,
    memberEmail: user.email,
    startsAt,
  });

  if (!result.ok) {
    if (result.reason === "slot_unavailable") {
      return jsonError(request, 409, {
        code: "slot_unavailable",
        message: "That time was just taken — pick another slot",
      });
    }
    if (result.reason === "invalid_slot") {
      return jsonError(request, 400, { code: "invalid_slot", message: "Invalid time slot" });
    }
    return jsonError(request, 503, { code: "not_configured", message: "Booking unavailable" });
  }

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
  const user = await getBetaLoungeUserOrNull();
  if (!user?.email) {
    return jsonError(request, 403, { code: "beta_required", message: "Active beta membership required" });
  }

  let body: { bookingId?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const bookingId = body.bookingId?.trim();
  if (!bookingId) {
    return jsonError(request, 400, { code: "invalid_request", message: "bookingId required" });
  }

  const result = await cancelOfficeBooking({
    bookingId,
    memberUserId: user.id,
    memberEmail: user.email,
  });

  if (!result.ok) {
    return jsonError(request, 404, { code: "not_found", message: "Booking not found" });
  }

  return jsonOk(request, { ok: true });
}
