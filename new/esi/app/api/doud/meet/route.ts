import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { createDoudMeetBooking, listTakenMeetStarts } from "@/lib/db/doud-meet-bookings";
import { isMeetDoudFoundUs, isMeetDoudTeamSize } from "@/lib/doud-meet/intake";
import {
  MEET_DOUD_MINUTES,
  MEET_DOUD_TIME_ZONE,
  isOfferedMeetDoudSlot,
  listMeetDoudSlots,
} from "@/lib/doud-meet/slots";
import { sendDoudMeetNotify } from "@/lib/email/send-doud-meet-notify";
import { isResendConfigured } from "@/lib/email/resend";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ").slice(0, max);
}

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
  let body: {
    name?: string;
    email?: string;
    company?: string;
    location?: string;
    teamSize?: string;
    making?: string;
    foundUs?: string;
    notes?: string;
    startsAt?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const name = cleanText(body.name, 80);
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const company = cleanText(body.company, 120);
  const location = cleanText(body.location, 120);
  const teamSize = cleanText(body.teamSize, 40);
  const making = cleanText(body.making, 200);
  const foundUs = cleanText(body.foundUs, 40);
  const notesRaw = typeof body.notes === "string" ? body.notes.trim().replace(/[ \t]+\n/g, "\n").slice(0, 800) : "";
  const notes = notesRaw.length ? notesRaw : null;
  const startsAt = typeof body.startsAt === "string" ? body.startsAt.trim() : "";

  if (!assertPublicIntakeRateLimit({ request, email, kind: "doud-meet" })) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many booking attempts. Try again shortly.",
    });
  }

  if (
    name.length < 1 ||
    !EMAIL_RE.test(email) ||
    company.length < 1 ||
    location.length < 1 ||
    making.length < 1 ||
    !isMeetDoudTeamSize(teamSize) ||
    !isMeetDoudFoundUs(foundUs) ||
    !startsAt
  ) {
    return jsonError(request, 400, {
      code: "missing_fields",
      message: "Name, email, company, location, team size, what you are making, how you found us, and a time are required",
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
    company,
    location,
    teamSize,
    making,
    foundUs,
    notes,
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
        company,
        location,
        teamSize,
        making,
        foundUs,
        notes,
        startsAt: slot.startsAt,
        endsAt: slot.endsAt,
        bookingId: created.id,
      });
      notified = sent.guest;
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
