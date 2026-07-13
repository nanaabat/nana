import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import {
  listInHouseCalendarEvents,
  listTestingStationMeta,
  resolveAdminCalendarIcsUrl,
  type InHouseBookingKind,
} from "@/lib/admin/inhouse-calendar";
import { updateBookingPrep } from "@/lib/beta/host-calendar";
import { getIntroBookingById } from "@/lib/db/beta-intro-bookings";
import type { PrepChecklistItem } from "@/lib/beta/host-prep-templates";

function startOfMonthUtc(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1, 0, 0, 0));
}

function endOfMonthUtc(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0, 23, 59, 59));
}

function parseKinds(raw: string | null): InHouseBookingKind[] | undefined {
  if (!raw?.trim()) return undefined;
  const allowed = new Set<InHouseBookingKind>([
    "intro",
    "office",
    "careers_interview",
    "head_lead_screen",
    "sales_demo",
    "ops_block",
    "test_station",
  ]);
  const kinds = raw
    .split(",")
    .map((k) => k.trim())
    .filter((k): k is InHouseBookingKind => allowed.has(k as InHouseBookingKind));
  return kinds.length ? kinds : undefined;
}

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const url = new URL(request.url);
  const monthRaw = url.searchParams.get("month"); // YYYY-MM
  const fromParam = url.searchParams.get("from");
  const toParam = url.searchParams.get("to");
  const kinds = parseKinds(url.searchParams.get("kinds"));

  let from: string;
  let to: string;

  if (fromParam && toParam) {
    from = new Date(fromParam).toISOString();
    to = new Date(toParam).toISOString();
  } else {
    const base = monthRaw && /^\d{4}-\d{2}$/.test(monthRaw)
      ? new Date(`${monthRaw}-01T12:00:00.000Z`)
      : new Date();
    // Pad one week before/after month so week view near edges works.
    const start = startOfMonthUtc(base);
    start.setUTCDate(start.getUTCDate() - 7);
    const end = endOfMonthUtc(base);
    end.setUTCDate(end.getUTCDate() + 7);
    from = start.toISOString();
    to = end.toISOString();
  }

  try {
    const events = await listInHouseCalendarEvents({ from, to, kinds });
    const icsUrl = await resolveAdminCalendarIcsUrl(admin.email);
    const includeStation = kinds?.includes("test_station");
    const missing_windows = includeStation
      ? (await listTestingStationMeta()).missing_windows
      : [];
    return jsonOk(request, {
      events,
      from,
      to,
      ics_url: icsUrl,
      admin_email: admin.email,
      missing_windows,
    });
  } catch (e) {
    return jsonError(request, 500, {
      code: "calendar_load_failed",
      message: e instanceof Error ? e.message : "Could not load calendar",
    });
  }
}

export async function PATCH(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;

  let body: {
    bookingId?: string;
    checklist?: PrepChecklistItem[];
    host_notes?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const bookingId = body.bookingId?.trim();
  if (!bookingId) {
    return jsonError(request, 400, { code: "missing_booking", message: "bookingId required" });
  }

  const booking = await getIntroBookingById(bookingId);
  if (!booking) {
    return jsonError(request, 404, { code: "not_found", message: "Booking not found" });
  }

  try {
    await updateBookingPrep({
      bookingId,
      hostEmail: booking.host_email,
      checklist: body.checklist,
      host_notes: body.host_notes,
    });
    return jsonOk(request, { ok: true });
  } catch (e) {
    return jsonError(request, 500, {
      code: "prep_update_failed",
      message: e instanceof Error ? e.message : "Could not save prep",
    });
  }
}
