import { env } from "@/config/env";
import {
  bookingKindLabel,
  defaultChecklist,
  mergeChecklist,
  prepKindFromBookingKind,
  type PrepChecklistItem,
  type PrepBookingKind,
} from "@/lib/beta/host-prep-templates";
import {
  getOrCreateHostCalendarToken,
  isSchedulerHost,
} from "@/lib/beta/host-calendar";
import {
  expandTestStationSessions,
  listAcceptedTestersWithWindows,
  listActiveTestersForStation,
  listTestStationMarks,
} from "@/lib/beta/test-station";
import {
  buildTestStationChecklist,
  deriveTestStationSessionStatus,
  TEST_STATION_STATUS_LABELS,
  type TestStationSessionStatus,
} from "@/lib/beta/test-station-status";
import { testerColorFromEmail } from "@/lib/beta/tester-color";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getSalesInquiryByBookingId } from "@/lib/db/sales-inquiries";
import { etParts } from "@/lib/issues/et-time";
import { getBetaIntroSchedulerConfig } from "@/lib/scheduling/beta-intro-config";

export type InHouseBookingKind = PrepBookingKind | "test_station";

export type InHouseCalendarEvent = {
  id: string;
  kind: InHouseBookingKind;
  kindLabel: string;
  starts_at: string;
  ends_at: string;
  host_email: string;
  member_email: string;
  /** Display name when known (testers / applicants). */
  member_name?: string | null;
  /** Stable color for testing-station identity chips. */
  member_color?: { bg: string; fg: string; border: string } | null;
  status: string;
  /** Testing station session ops status (colors + checklist). */
  testStationStatus?: TestStationSessionStatus | "scheduled" | "done";
  testStationStatusLabel?: string;
  /** How many testers share this same ET weekday+hour in the loaded range (overlap count). */
  slot_overlap_count?: number;
  prep: {
    checklist: PrepChecklistItem[];
    host_notes: string;
    member_context: Record<string, unknown>;
  };
};

function parseKind(raw: unknown): PrepBookingKind {
  return prepKindFromBookingKind(String(raw ?? "intro"));
}

/**
 * Shared in-house calendar: confirmed + active holds across scheduler hosts
 * in [from, to], with prep + sales inquiry context when applicable.
 */
export async function listInHouseCalendarEvents(params: {
  from: string;
  to: string;
  kinds?: InHouseBookingKind[];
}): Promise<InHouseCalendarEvent[]> {
  const kindFilter = params.kinds?.length ? new Set(params.kinds) : null;
  // Default "all" = meetings only. Testing station is a separate Ops surface.
  const includeMeetings =
    !kindFilter ||
    [...kindFilter].some((k) => k !== "test_station");
  const includeTestStation = Boolean(kindFilter?.has("test_station"));

  const meetings = includeMeetings
    ? await listMeetingCalendarEvents({
        from: params.from,
        to: params.to,
        kinds: params.kinds?.filter((k) => k !== "test_station"),
      })
    : [];

  const station = includeTestStation
    ? await listTestingStationCalendarEvents({
        from: params.from,
        to: params.to,
      })
    : [];

  return [...meetings, ...station].sort((a, b) =>
    a.starts_at.localeCompare(b.starts_at),
  );
}

export async function listTestingStationMeta() {
  const all = await listAcceptedTestersWithWindows();
  return {
    missing_windows: all.filter((t) => t.missingWindows),
    testers_with_windows: all.filter((t) => !t.missingWindows),
  };
}

async function listMeetingCalendarEvents(params: {
  from: string;
  to: string;
  kinds?: PrepBookingKind[];
}): Promise<InHouseCalendarEvent[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("beta_intro_bookings")
    .select("id, booking_kind, starts_at, ends_at, host_email, applicant_email, status, hold_expires_at")
    .in("status", ["confirmed", "hold"])
    .gte("starts_at", params.from)
    .lte("starts_at", params.to)
    .order("starts_at", { ascending: true })
    .limit(500);

  if (error) {
    if (/beta_intro_bookings|relation|does not exist/i.test(error.message)) return [];
    // Pre-migration: hold not in status check — fall back to confirmed only.
    if (/hold|status|check|hold_expires_at/i.test(error.message)) {
      const fallback = await admin
        .from("beta_intro_bookings")
        .select("id, booking_kind, starts_at, ends_at, host_email, applicant_email, status")
        .eq("status", "confirmed")
        .gte("starts_at", params.from)
        .lte("starts_at", params.to)
        .order("starts_at", { ascending: true })
        .limit(500);
      if (fallback.error) {
        if (/beta_intro_bookings|relation|does not exist/i.test(fallback.error.message)) return [];
        throw new Error(fallback.error.message);
      }
      return buildInHouseEvents(fallback.data ?? [], params.kinds);
    }
    throw new Error(error.message);
  }

  const nowMs = Date.now();
  const active = (data ?? []).filter((row) => {
    if (row.status === "confirmed") return true;
    if (row.status !== "hold") return false;
    const exp = row.hold_expires_at ? new Date(String(row.hold_expires_at)).getTime() : 0;
    return !exp || exp > nowMs;
  });

  return buildInHouseEvents(active, params.kinds);
}

async function listTestingStationCalendarEvents(params: {
  from: string;
  to: string;
}): Promise<InHouseCalendarEvent[]> {
  const fromParts = etParts(new Date(params.from));
  const toParts = etParts(new Date(params.to));
  const [testers, marks] = await Promise.all([
    listActiveTestersForStation(),
    listTestStationMarks({
      fromDate: fromParts.dateStr,
      toDate: toParts.dateStr,
    }),
  ]);
  const sessions = expandTestStationSessions({
    testers,
    fromIso: params.from,
    toIso: params.to,
    marks,
  });

  const markByKey = new Map(
    marks.map((m) => [`${m.email}|${m.et_date}|${m.hour}`, m]),
  );

  // Count unique testers per recurring weekday+hour across the loaded range.
  const weeklySlotCounts = new Map<string, Set<string>>();
  for (const s of sessions) {
    const p = etParts(new Date(s.startsAt));
    const key = `${p.weekday}|${s.hour}`;
    const set = weeklySlotCounts.get(key) ?? new Set<string>();
    set.add(s.email);
    weeklySlotCounts.set(key, set);
  }

  const now = new Date();
  return sessions.map((s) => {
    const p = etParts(new Date(s.startsAt));
    const overlap = weeklySlotCounts.get(`${p.weekday}|${s.hour}`)?.size ?? 1;
    const color = testerColorFromEmail(s.email);
    const mark = markByKey.get(`${s.email}|${s.etDate}|${s.hour}`);
    const status = deriveTestStationSessionStatus({
      startsAt: s.startsAt,
      endsAt: s.endsAt,
      preTestSentAt: mark?.pre_test_sent_at ?? null,
      markedDoneAt: mark?.marked_done_at ?? (s.done ? s.endsAt : null),
      now,
    });
    const checklist = buildTestStationChecklist({
      status,
      preTestSentAt: mark?.pre_test_sent_at ?? null,
      markedDoneAt: mark?.marked_done_at ?? (s.done ? s.endsAt : null),
    });
    return {
      id: s.id,
      kind: "test_station" as const,
      kindLabel: `Testing · ${TEST_STATION_STATUS_LABELS[status]}`,
      starts_at: s.startsAt,
      ends_at: s.endsAt,
      host_email: "testing-station@tryesi.com",
      member_email: s.email,
      member_name: s.name,
      member_color: { bg: color.bg, fg: color.fg, border: color.border },
      status,
      testStationStatus: status,
      testStationStatusLabel: TEST_STATION_STATUS_LABELS[status],
      slot_overlap_count: overlap,
      prep: {
        checklist: checklist.map((c) => ({
          id: c.id,
          label: c.label,
          done: c.done,
        })),
        host_notes: "",
        member_context: {
          email: s.email,
          name: s.name,
          et_date: s.etDate,
          hour: s.hour,
          beta_request_id: s.betaRequestId,
          overlap_ok: true,
          slot_overlap_count: overlap,
          pre_test_sent_at: mark?.pre_test_sent_at ?? null,
          marked_done_at: mark?.marked_done_at ?? null,
          last_admin_action: mark?.last_admin_action ?? null,
          ops_checklist: checklist,
          session_status: status,
        },
      },
    };
  });
}

async function buildInHouseEvents(
  rows: Array<Record<string, unknown>>,
  kinds?: PrepBookingKind[],
): Promise<InHouseCalendarEvent[]> {
  const kindFilter = kinds?.length ? new Set(kinds) : null;
  const filtered = rows.filter((row) => {
    const kind = parseKind(row.booking_kind);
    return !kindFilter || kindFilter.has(kind);
  });

  const events: InHouseCalendarEvent[] = [];
  for (const row of filtered) {
    const kind = parseKind(row.booking_kind);
    const booking = {
      id: String(row.id),
      kind,
      starts_at: String(row.starts_at),
      ends_at: String(row.ends_at),
      host_email: String(row.host_email),
      member_email: String(row.applicant_email),
      status: String(row.status),
    };

    let prep: {
      checklist: PrepChecklistItem[];
      host_notes: string;
      member_context: Record<string, unknown>;
    };
    try {
      prep = await getOrCreateInHousePrep(booking);
    } catch (err) {
      console.error("[inhouse-calendar] prep failed", booking.id, err);
      prep = {
        checklist: defaultChecklist(kind),
        host_notes: "",
        member_context: { email: booking.member_email },
      };
    }

    events.push({
      ...booking,
      kindLabel:
        booking.status === "hold"
          ? `${bookingKindLabel(kind)} (hold)`
          : bookingKindLabel(kind),
      prep,
    });
  }

  return events;
}

async function getOrCreateInHousePrep(booking: {
  id: string;
  kind: PrepBookingKind;
  host_email: string;
  member_email: string;
}): Promise<{
  checklist: PrepChecklistItem[];
  host_notes: string;
  member_context: Record<string, unknown>;
}> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return { checklist: defaultChecklist(booking.kind), host_notes: "", member_context: {} };
  }

  const { data: existing, error: selectError } = await admin
    .from("beta_booking_prep")
    .select("*")
    .eq("booking_id", booking.id)
    .maybeSingle();

  if (selectError && !/beta_booking_prep|relation|does not exist/i.test(selectError.message)) {
    throw new Error(selectError.message);
  }

  const member_context = await buildContextForKind(booking);

  const autoDone: string[] = [];
  if (booking.kind === "sales_demo") {
    if (member_context.sales_topic || member_context.sales_message) {
      autoDone.push("review-inquiry");
    }
    if (member_context.sales_priority === "high") autoDone.push("priority");
  }
  if (
    (booking.kind === "intro" ||
      booking.kind === "careers_interview" ||
      booking.kind === "head_lead_screen") &&
    member_context.has_application
  ) {
    autoDone.push("review-app");
  }

  if (existing) {
    return {
      checklist: mergeChecklist(
        existing.checklist as PrepChecklistItem[],
        booking.kind,
        autoDone,
      ),
      host_notes: String(existing.host_notes ?? ""),
      member_context: (existing.member_context as Record<string, unknown>) ?? member_context,
    };
  }

  const checklist = defaultChecklist(booking.kind, autoDone);
  const { error: insertError } = await admin.from("beta_booking_prep").insert({
    booking_id: booking.id,
    host_email: booking.host_email,
    checklist,
    host_notes: "",
    member_context,
  });

  if (insertError && !/beta_booking_prep|relation|does not exist/i.test(insertError.message)) {
    // Still show the meeting — prep is best-effort.
    console.error("[inhouse-calendar] prep insert", insertError.message);
  }

  return { checklist, host_notes: "", member_context };
}

async function buildContextForKind(booking: {
  id: string;
  kind: PrepBookingKind;
  member_email: string;
}): Promise<Record<string, unknown>> {
  if (booking.kind === "sales_demo") {
    const inquiry = await getSalesInquiryByBookingId(booking.id);
    return {
      email: booking.member_email,
      sales_company: inquiry?.company ?? null,
      sales_topic: inquiry?.topic ?? null,
      sales_message: inquiry?.message ?? null,
      sales_priority: inquiry?.priority ?? null,
      sales_status: inquiry?.status ?? null,
    };
  }

  return {
    email: booking.member_email,
    has_application: true,
  };
}

export function buildInHouseIcsFeed(
  events: InHouseCalendarEvent[],
  hostEmail: string,
): string {
  const config = getBetaIntroSchedulerConfig();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Esi//In-house Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Esi in-house calendar",
    `X-WR-TIMEZONE:${config.timezone}`,
  ];

  const icsDate = (iso: string) =>
    new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  for (const ev of events) {
    const company =
      typeof ev.prep.member_context.sales_company === "string"
        ? ev.prep.member_context.sales_company
        : null;
    const title = company
      ? `${ev.kindLabel} · ${company}`
      : `${ev.kindLabel} · ${ev.member_email}`;
    const undone = ev.prep.checklist.filter((c) => !c.done).length;
    const desc = [
      `Type: ${ev.kindLabel}`,
      `Guest: ${ev.member_email}`,
      `Host: ${ev.host_email}`,
      company ? `Company: ${company}` : "",
      `Prep left: ${undone}`,
      ...ev.prep.checklist.map((c) => `${c.done ? "[x]" : "[ ]"} ${c.label}`),
      ev.prep.host_notes ? `Notes: ${ev.prep.host_notes}` : "",
    ]
      .filter(Boolean)
      .join("\\n");

    lines.push(
      "BEGIN:VEVENT",
      `UID:${ev.id}@esi.inhouse`,
      `DTSTAMP:${icsDate(new Date().toISOString())}`,
      `DTSTART:${icsDate(ev.starts_at)}`,
      `DTEND:${icsDate(ev.ends_at)}`,
      `SUMMARY:${title.replace(/,/g, "\\,")}`,
      `DESCRIPTION:${desc}`,
      `ORGANIZER;CN=Esi:mailto:${hostEmail}`,
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export async function resolveAdminCalendarIcsUrl(
  adminEmail: string,
): Promise<string | null> {
  if (!isSchedulerHost(adminEmail)) return null;
  const token = await getOrCreateHostCalendarToken(adminEmail);
  if (!token) return null;
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  return `${base}/api/beta/calendar/feed?token=${token}`;
}

export { isSchedulerHost };
