import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { createDoudMeetBooking, listTakenMeetStarts } from "@/lib/db/doud-meet-bookings";
import {
  MEET_DOUD_MINUTES,
  MEET_DOUD_TIME_ZONE,
  isOfferedMeetDoudSlot,
  listMeetDoudSlots,
} from "@/lib/doud-meet/slots";
import { sendDoudMeetNotify } from "@/lib/email/send-doud-meet-notify";
import { isResendConfigured } from "@/lib/email/resend";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const GET = withApiHandler("doud/meet", async (request) => {
  const now = new Date();
  const taken = await listTakenMeetStarts(now.toISOString());
  return jsonOk(request, {
    timeZone: MEET_DOUD_TIME_ZONE,
    durationMinutes: MEET_DOUD_MINUTES,
    slots: listMeetDoudSlots(now, taken),
  });
});

export const POST = withApiHandler("doud/meet", async (request) => {
  let body: { name?: string; email?: string; startsAt?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const name = body.name?.trim().replace(/\s+/g, " ") ?? "";
  const email = body.email?.trim().toLowerCase() ?? "";
  const startsAt = body.startsAt?.trim() ?? "";

  if (!assertPublicIntakeRateLimit({ request, email, kind: "doud-meet" })) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many booking attempts. Try again shortly.",
    });
  }

  if (name.length < 1 || name.length > 80 || !EMAIL_RE.test(email) || !startsAt) {
    return jsonError(request, 400, {
      code: "missing_fields",
      message: "Name, email, and a time are required",
    });
  }

  const now = new Date();
  const taken = await listTakenMeetStarts(now.toISOString());
  const slot = listMeetDoudSlots(now, taken).find(
    (item) => new Date(item.startsAt).getTime() === new Date(startsAt).getTime(),
  );
  if (!slot || !isOfferedMeetDoudSlot(slot.startsAt, now, taken)) {
    return jsonError(request, 409, {
      code: "slot_unavailable",
      message: "That time is no longer open. Pick another.",
    });
  }

  const created = await createDoudMeetBooking({
    name,
    email,
    startsAt: slot.startsAt,
    endsAt: slot.endsAt,
    timeZone: MEET_DOUD_TIME_ZONE,
  });
  if (!created.ok) {
    return jsonError(request, created.reason === "taken" ? 409 : 503, {
      code: created.reason === "taken" ? "slot_unavailable" : "unavailable",
      message:
        created.reason === "taken"
          ? "That time was just taken. Pick another."
          : "Booking is not available yet.",
    });
  }

  let notified = false;
  if (isResendConfigured()) {
    try {
      const sent = await sendDoudMeetNotify({
        name,
        email,
        startsAt: slot.startsAt,
        bookingId: created.id,
      });
      notified = sent.ok;
      if (!sent.ok) console.error("[doud-meet] notify skipped", sent.reason);
    } catch (err) {
      console.error("[doud-meet] notify failed", err instanceof Error ? err.message : err);
    }
  }

  return jsonOk(request, {
    id: created.id,
    startsAt: slot.startsAt,
    endsAt: slot.endsAt,
    notified,
  });
});
