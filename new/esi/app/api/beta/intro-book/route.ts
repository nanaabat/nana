import { jsonError, jsonOk, getOrCreateRequestId } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { logBookingEvent } from "@/lib/api/log-api-failure";
import { isBetaIntroSchedulerConfigured } from "@/lib/scheduling/beta-intro-config";
import { holdSlot, releaseSlot } from "@/lib/scheduling/slot-service";

/**
 * Soft-hold (POST) / release (DELETE) for shared Slot Service.
 * /beta and /join-beta call this on pick so the slot disappears from every surface.
 */
export const POST = withApiHandler("beta/intro-book", async (request) => {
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
  const requestId = getOrCreateRequestId(request);

  if (!email) {
    return jsonError(request, 400, { code: "email_required", message: "Email is required" });
  }
  if (!startsAt) {
    return jsonError(request, 400, { code: "slot_required", message: "Pick a time slot" });
  }

  if (
    !assertPublicIntakeRateLimit({
      request,
      email,
      kind: "beta-intro-book",
      ipMaxPerMinute: 30,
      emailMaxPerMinute: 20,
    })
  ) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many booking attempts. Wait a minute and try again.",
    });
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
    logBookingEvent({
      route: "beta/intro-book",
      event: "hold_rejected",
      requestId,
      code: result.reason,
      extra: { bookingKind: kind },
    });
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

  logBookingEvent({
    route: "beta/intro-book",
    event: "held",
    requestId,
    extra: { bookingId: result.booking.id, bookingKind: kind },
  });

  return jsonOk(request, {
    booking: {
      id: result.booking.id,
      startsAt: result.booking.startsAt,
      endsAt: result.booking.endsAt,
      hostName: "Esi Team",
      status: result.booking.status,
      holdExpiresAt: result.booking.holdExpiresAt,
    },
  });
});

export const DELETE = withApiHandler("beta/intro-book:delete", async (request) => {
  let body: { bookingId?: string; email?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const bookingId = body.bookingId?.trim();
  const email = body.email?.trim().toLowerCase();
  if (!bookingId || !email) {
    return jsonError(request, 400, {
      code: "invalid_request",
      message: "bookingId and email required",
    });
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
});
