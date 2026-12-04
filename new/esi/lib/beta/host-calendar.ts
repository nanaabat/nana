import { randomBytes } from "crypto";
import { env } from "@/config/env";
import {
  bookingKindLabel,
  defaultChecklist,
  mergeChecklist,
  prepKindFromBookingKind,
  type PrepChecklistItem,
  type PrepBookingKind,
} from "@/lib/beta/host-prep-templates";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { listBetaCodeRequests } from "@/lib/db/beta-code-requests";
import { listBetaLoungeThreads } from "@/lib/db/beta-lounge";
import { fetchUserSubscription } from "@/lib/db/subscriptions";
import { subscriptionSummaryFromRow } from "@/lib/billing/require-subscription";
import { getBetaIntroSchedulerConfig } from "@/lib/scheduling/beta-intro-config";
import { getSalesInquiryByBookingId } from "@/lib/db/sales-inquiries";
import { calendarMailbox } from "@/lib/config/doud-domain-env";

export type HostBookingEvent = {
  id: string;
  kind: PrepBookingKind;
  starts_at: string;
  ends_at: string;
  host_email: string;
  member_email: string;
  member_user_id: string | null;
  status: string;
};

export type HostCalendarEvent = HostBookingEvent & {
  prep: {
    checklist: PrepChecklistItem[];
    host_notes: string;
    member_context: Record<string, unknown>;
  };
};

function calendarSecret(): string {
  return env.ESI_BETA_CALENDAR_SECRET?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.slice(0, 32) || "esi-beta-calendar-dev";
}

export async function getOrCreateHostCalendarToken(hostEmail: string): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const email = hostEmail.trim().toLowerCase();
  const { data: existing, error: selectError } = await admin
    .from("beta_host_calendar_tokens")
    .select("token")
    .eq("host_email", email)
    .maybeSingle();

  if (selectError) {
    if (/beta_host_calendar_tokens|relation|does not exist/i.test(selectError.message)) return null;
    throw new Error(selectError.message);
  }

  if (existing?.token) return String(existing.token);

  const token = randomBytes(24).toString("hex");
  const { error } = await admin.from("beta_host_calendar_tokens").insert({ host_email: email, token });
  if (error) {
    if (/beta_host_calendar_tokens|relation|does not exist/i.test(error.message)) return null;
    if (!/duplicate|unique/i.test(error.message)) throw new Error(error.message);
  }
  return token;
}

export async function resolveHostFromCalendarToken(token: string): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || !token.trim()) return null;

  const { data } = await admin
    .from("beta_host_calendar_tokens")
    .select("host_email")
    .eq("token", token.trim())
    .maybeSingle();

  return data?.host_email ? String(data.host_email) : null;
}

async function fetchUpcomingBookings(hostEmail: string): Promise<HostBookingEvent[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const email = hostEmail.trim().toLowerCase();
  const now = new Date().toISOString();

  const { data, error } = await admin
    .from("beta_intro_bookings")
    .select(
      "id, booking_kind, starts_at, ends_at, host_email, applicant_email, member_user_id, status, hold_expires_at",
    )
    .eq("host_email", email)
    .in("status", ["confirmed", "hold"])
    .gte("starts_at", now)
    .order("starts_at", { ascending: true })
    .limit(60);

  if (error) {
    if (/beta_intro_bookings|relation|does not exist/i.test(error.message)) return [];
    if (/hold|hold_expires_at|status|check/i.test(error.message)) {
      const fallback = await admin
        .from("beta_intro_bookings")
        .select(
          "id, booking_kind, starts_at, ends_at, host_email, applicant_email, member_user_id, status",
        )
        .eq("host_email", email)
        .eq("status", "confirmed")
        .gte("starts_at", now)
        .order("starts_at", { ascending: true })
        .limit(60);
      if (fallback.error) {
        if (/beta_intro_bookings|relation|does not exist/i.test(fallback.error.message)) return [];
        throw new Error(fallback.error.message);
      }
      return (fallback.data ?? []).map((row) => mapHostBookingRow(row));
    }
    throw new Error(error.message);
  }

  const nowMs = Date.now();
  return ((data ?? []) as Array<Record<string, unknown>>)
    .filter((row) => {
      if (row.status === "confirmed") return true;
      if (row.status !== "hold") return false;
      const exp = row.hold_expires_at ? new Date(String(row.hold_expires_at)).getTime() : 0;
      return !exp || exp > nowMs;
    })
    .map((row) => mapHostBookingRow(row));
}

function mapHostBookingRow(row: Record<string, unknown>): HostBookingEvent {
  const status = String(row.status ?? "confirmed");
  return {
    id: String(row.id),
    kind: prepKindFromBookingKind(String(row.booking_kind ?? "intro")),
    starts_at: String(row.starts_at),
    ends_at: String(row.ends_at),
    host_email: String(row.host_email),
    member_email: String(row.applicant_email),
    member_user_id: row.member_user_id ? String(row.member_user_id) : null,
    status,
  };
}

async function buildMemberContext(
  memberEmail: string,
  memberUserId: string | null,
  bookingId: string,
  kind: PrepBookingKind,
) {
  const email = memberEmail.trim().toLowerCase();

  if (kind === "sales_demo") {
    const inquiry = await getSalesInquiryByBookingId(bookingId);
    return {
      email,
      sales_company: inquiry?.company ?? null,
      sales_topic: inquiry?.topic ?? null,
      sales_message: inquiry?.message ?? null,
      sales_priority: inquiry?.priority ?? null,
      open_thread_count: 0,
      open_threads: [],
      beta_application_status: null,
      subscription_active: false,
    };
  }

  const threads = await listBetaLoungeThreads({ limit: 100 });
  const theirs = threads.filter((t) => t.author_email.toLowerCase() === email && t.status === "open");

  const requests = (await listBetaCodeRequests()) ?? [];
  const application = requests.find((r) => r.email.toLowerCase() === email) ?? null;

  let subscriptionActive = false;
  if (memberUserId) {
    const sub = subscriptionSummaryFromRow(await fetchUserSubscription(memberUserId));
    subscriptionActive = Boolean(sub?.active);
  }

  return {
    email,
    open_thread_count: theirs.length,
    open_threads: theirs.slice(0, 5).map((t) => ({
      id: t.id,
      kind: t.kind,
      title: t.title,
      reply_count: t.reply_count,
    })),
    beta_application_status: application?.status ?? null,
    subscription_active: subscriptionActive,
  };
}

async function autoDoneIds(
  context: Record<string, unknown>,
  kind: PrepBookingKind,
): Promise<string[]> {
  const done: string[] = [];
  if (kind === "intro" && context.beta_application_status) done.push("review-app");
  if (kind === "sales_demo") {
    if (context.sales_topic || context.sales_message) done.push("review-inquiry");
    if (context.sales_priority === "high") done.push("priority");
  }
  if ((context.open_thread_count as number) > 0) done.push("open-threads");
  if (context.subscription_active) done.push("subscription");
  const accessThreads = ((context.open_threads as { kind: string }[]) ?? []).some(
    (t) => t.kind === "access",
  );
  if (accessThreads) done.push("access-issues");
  return done;
}

async function getOrCreatePrep(
  booking: HostBookingEvent
): Promise<{ checklist: PrepChecklistItem[]; host_notes: string; member_context: Record<string, unknown> }> {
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

  const member_context = await buildMemberContext(
    booking.member_email,
    booking.member_user_id,
    booking.id,
    booking.kind,
  );
  const autoDone = await autoDoneIds(member_context, booking.kind);

  if (existing) {
    return {
      checklist: mergeChecklist(existing.checklist as PrepChecklistItem[], booking.kind, autoDone),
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
    throw new Error(insertError.message);
  }

  return { checklist, host_notes: "", member_context };
}

export async function fetchHostCalendar(hostEmail: string): Promise<HostCalendarEvent[]> {
  const bookings = await fetchUpcomingBookings(hostEmail);
  const events: HostCalendarEvent[] = [];

  for (const booking of bookings) {
    const prep = await getOrCreatePrep(booking);
    events.push({ ...booking, prep });
  }

  return events;
}

export async function updateBookingPrep(input: {
  bookingId: string;
  hostEmail: string;
  checklist?: PrepChecklistItem[];
  host_notes?: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.checklist) patch.checklist = input.checklist;
  if (input.host_notes !== undefined) patch.host_notes = input.host_notes.slice(0, 4000);

  const { error } = await admin
    .from("beta_booking_prep")
    .update(patch)
    .eq("booking_id", input.bookingId)
    .eq("host_email", input.hostEmail.trim().toLowerCase());

  if (error) throw new Error(error.message);
}

function icsDate(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

/**
 * Public ICS feed is token-gated but still URL-leakable (logs, referrers, forwards).
 * Keep titles useful for hosts without embedding applicant emails, prep notes, or
 * internal checklist text in the calendar payload.
 */
export function buildHostIcsFeed(events: HostCalendarEvent[], _hostEmail: string): string {
  const config = getBetaIntroSchedulerConfig();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Esi//Beta Host Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Esi in-house calendar",
    `X-WR-TIMEZONE:${config.timezone}`,
  ];

  for (const ev of events) {
    const company =
      typeof ev.prep.member_context.sales_company === "string"
        ? ev.prep.member_context.sales_company.trim().slice(0, 80)
        : "";
    const titleBase = company
      ? `${bookingKindLabel(ev.kind)} · ${company}`
      : bookingKindLabel(ev.kind);
    const title = ev.status === "hold" ? `[Hold] ${titleBase}` : titleBase;
    const undone = ev.prep.checklist.filter((c) => !c.done).length;
    const desc = [
      `Type: ${bookingKindLabel(ev.kind)}`,
      `Status: ${ev.status}`,
      `Booking: ${ev.id}`,
      undone > 0 ? `Prep items left: ${undone}` : "Prep: clear",
      "Details: open Host calendar in Esi Admin",
    ].join("\\n");

    lines.push(
      "BEGIN:VEVENT",
      `UID:${ev.id}@esi.beta`,
      `DTSTAMP:${icsDate(new Date().toISOString())}`,
      `DTSTART:${icsDate(ev.starts_at)}`,
      `DTEND:${icsDate(ev.ends_at)}`,
      `SUMMARY:${title.replace(/,/g, "\\,")}`,
      `DESCRIPTION:${desc}`,
      `STATUS:${ev.status === "hold" ? "TENTATIVE" : "CONFIRMED"}`,
      `ORGANIZER;CN=Esi:mailto:${calendarMailbox()}`,
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function isSchedulerHost(email: string | null | undefined): boolean {
  if (!email) return false;
  const hosts = getBetaIntroSchedulerConfig().hosts;
  return hosts.includes(email.trim().toLowerCase());
}