import { jsonError, jsonOk } from "@/lib/api/http-error";
import { isBetaIntroSchedulerConfigured } from "@/lib/scheduling/beta-intro-config";
import { holdSlot, releaseSlot } from "@/lib/scheduling/slot-service";

/**
 * Soft-hold (POST) / release (DELETE) for shared Slot Service.
 * /beta and /join-beta call this on pick so the slot disappears from every surface.
 */
export async function POST(request: Request) {
  let body: {
    email?: string;
    startsAt?: string;
    previousHoldId?: string;
    bookingKind?: string;
    durationMinutes?: number;
  };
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

  const kind =
    body.bookingKind === "head_lead_screen" ||
    body.bookingKind === "sales_demo" ||
    body.bookingKind === "careers_interview" ||
    body.bookingKind === "office" ||
    body.bookingKind === "intro"
      ? body.bookingKind
      : "intro";

  const durationMinutes =
    typeof body.durationMinutes === "number" && Number.isFinite(body.durationMinutes)
      ? Math.max(15, Math.min(480, Math.round(body.durationMinutes)))
      : undefined;

  const result = await holdSlot({
    applicantEmail: email,
    startsAt,
    previousHoldId: body.previousHoldId,
    bookingKind: kind,
    durationMinutes,
  });
  if (!result.ok) {
    if (result.reason === "slot_unavailable") {
      return jsonError(request, 409, {
        code: "slot_unavailable",
        message: "That time was just taken. Pick another open slot.",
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

  return jsonOk(request, {
    booking: {
      id: result.booking.id,
      startsAt: result.booking.startsAt,
      endsAt: result.booking.endsAt,
      hostEmail: result.booking.hostEmail,
      status: result.booking.status,
      holdExpiresAt: result.booking.holdExpiresAt,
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

  const result = await releaseSlot({ bookingId, applicantEmail: email });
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
