import {
  getBetaIntroSchedulerConfig,
  hostDisplayName,
  type BetaIntroSchedulerConfig,
} from "@/lib/scheduling/beta-intro-config";

export type BetaIntroSlot = {
  startsAt: string;
  endsAt: string;
  hostEmail: string;
  hostName: string;
};

type ZonedParts = {
  weekday: number;
  hour: number;
  minute: number;
  year: number;
  month: number;
  day: number;
};

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";

  return {
    weekday: WEEKDAY_MAP[get("weekday")] ?? 0,
    hour: Number.parseInt(get("hour"), 10),
    minute: Number.parseInt(get("minute"), 10),
    year: Number.parseInt(get("year"), 10),
    month: Number.parseInt(get("month"), 10),
    day: Number.parseInt(get("day"), 10),
  };
}

function isWithinBusinessHours(
  parts: ZonedParts,
  config: BetaIntroSchedulerConfig
): boolean {
  if (!config.weekdays.includes(parts.weekday)) return false;
  const startMins = config.startHour * 60;
  const endMins = config.endHour * 60;
  const slotStart = parts.hour * 60 + parts.minute;
  const slotEnd = slotStart + config.slotMinutes;
  return slotStart >= startMins && slotEnd <= endMins;
}

function bookingKey(hostEmail: string, startsAt: string): string {
  return `${hostEmail}|${startsAt}`;
}

type ExistingBooking = {
  host_email: string;
  starts_at: string;
  /** When omitted, treat as a point booking at starts_at (legacy callers). */
  ends_at?: string;
};

function overlapsInterval(
  startMs: number,
  endMs: number,
  otherStartMs: number,
  otherEndMs: number,
): boolean {
  return startMs < otherEndMs && endMs > otherStartMs;
}

/** Shared in-house calendar: any host's hold/confirmed blocks that wall-clock window for everyone. */
function isTimeBlockedBySharedCalendar(
  startMs: number,
  endMs: number,
  existingBookings: ExistingBooking[],
  slotMinutes: number,
): boolean {
  const fallbackEndMs = (startsAt: string) =>
    new Date(startsAt).getTime() + slotMinutes * 60 * 1000;

  return existingBookings.some((b) => {
    const bStart = new Date(b.starts_at).getTime();
    if (Number.isNaN(bStart)) return false;
    const bEnd = b.ends_at ? new Date(b.ends_at).getTime() : fallbackEndMs(b.starts_at);
    if (Number.isNaN(bEnd)) return false;
    return overlapsInterval(startMs, endMs, bStart, bEnd);
  });
}

function pickHostForSlot(
  hosts: string[],
  startsAt: string,
  bookedKeys: Set<string>,
  hostBookingCounts: Map<string, number>
): string | null {
  const available = hosts.filter((host) => !bookedKeys.has(bookingKey(host, startsAt)));
  if (!available.length) return null;

  available.sort((a, b) => {
    const countDiff = (hostBookingCounts.get(a) ?? 0) - (hostBookingCounts.get(b) ?? 0);
    if (countDiff !== 0) return countDiff;
    return a.localeCompare(b);
  });

  const chosen = available[0]!;
  hostBookingCounts.set(chosen, (hostBookingCounts.get(chosen) ?? 0) + 1);
  return chosen;
}

/** Add calendar days to a Y-M-D triple (month is 1-12). */
export function addCalendarDays(
  year: number,
  month: number,
  day: number,
  days: number
): { year: number; month: number; day: number } {
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  };
}

/**
 * Convert a wall-clock date/time in `timeZone` to a UTC Date.
 * Iteratively corrects for DST so Monday 9am ET stays Monday 9am ET.
 */
export function zonedWallTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string
): Date {
  let guess = Date.UTC(year, month - 1, day, hour, minute, 0);
  for (let i = 0; i < 4; i++) {
    const parts = getZonedParts(new Date(guess), timeZone);
    const asUtc = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      0
    );
    const desired = Date.UTC(year, month - 1, day, hour, minute, 0);
    const delta = desired - asUtc;
    if (delta === 0) break;
    guess += delta;
  }
  return new Date(guess);
}

/**
 * Start of the calendar day that is `offsetDays` after "today" in `timeZone`
 * (midnight local). Offset 0 = today at 00:00 in that zone — not "now + N hours".
 */
export function calendarDayStartUtc(
  now: Date,
  offsetDays: number,
  timeZone: string
): Date {
  const parts = getZonedParts(now, timeZone);
  const target = addCalendarDays(parts.year, parts.month, parts.day, Math.max(0, offsetDays));
  return zonedWallTimeToUtc(target.year, target.month, target.day, 0, 0, timeZone);
}

export function listAvailableIntroSlots(
  existingBookings: ExistingBooking[],
  now = new Date(),
  options?: { startOffsetDays?: number; horizonDays?: number },
): BetaIntroSlot[] {
  const config = getBetaIntroSchedulerConfig();
  if (!config.hosts.length) return [];

  const bookedKeys = new Set(
    existingBookings
      .map((b) => bookingKey(b.host_email.toLowerCase(), b.starts_at))
  );

  const hostBookingCounts = new Map<string, number>();
  for (const booking of existingBookings) {
    const host = booking.host_email.toLowerCase();
    hostBookingCounts.set(host, (hostBookingCounts.get(host) ?? 0) + 1);
  }

  const startOffsetDays = Math.max(0, options?.startOffsetDays ?? 0);
  const horizonDays = Math.max(1, options?.horizonDays ?? config.horizonDays);
  // Anchor to calendar midnights in the scheduler timezone so "next Monday"
  // does not drift as the clock moves (e.g. Friday evening must still show
  // Monday 9am–9pm ET, not Monday evening onward).
  const windowStart = calendarDayStartUtc(now, startOffsetDays, config.timezone);
  const horizonEnd = calendarDayStartUtc(now, startOffsetDays + horizonDays, config.timezone);
  const stepMs = config.slotMinutes * 60 * 1000;
  const minLeadMs = 2 * 60 * 60 * 1000;
  // Lead time only applies to "this week" (offset 0). Future-week windows
  // are already days away — do not trim morning slots as "today" advances.
  let t =
    startOffsetDays > 0
      ? windowStart.getTime()
      : Math.max(windowStart.getTime(), now.getTime() + minLeadMs);
  t = Math.floor(t / 60_000) * 60_000;

  // Snap to the next slot boundary in the configured timezone.
  for (let i = 0; i < config.slotMinutes; i++) {
    const parts = getZonedParts(new Date(t), config.timezone);
    if (parts.minute % config.slotMinutes === 0) break;
    t += 60_000;
  }

  const slots: BetaIntroSlot[] = [];
  const seenStarts = new Set<string>();

  for (; t < horizonEnd.getTime(); t += stepMs) {
    const instant = new Date(t);
    const parts = getZonedParts(instant, config.timezone);
    if (parts.minute % config.slotMinutes !== 0) continue;
    if (!isWithinBusinessHours(parts, config)) continue;

    const startsAt = instant.toISOString();
    if (seenStarts.has(startsAt)) continue;

    const endMs = instant.getTime() + stepMs;
    // Match hold/confirm: one active booking blocks the wall-clock window for every host.
    if (isTimeBlockedBySharedCalendar(instant.getTime(), endMs, existingBookings, config.slotMinutes)) {
      continue;
    }

    const hostEmail = pickHostForSlot(config.hosts, startsAt, bookedKeys, hostBookingCounts);
    if (!hostEmail) continue;

    seenStarts.add(startsAt);
    bookedKeys.add(bookingKey(hostEmail, startsAt));

    slots.push({
      startsAt,
      endsAt: new Date(endMs).toISOString(),
      hostEmail,
      hostName: hostDisplayName(hostEmail),
    });

    if (slots.length >= config.maxSlots) break;
  }

  return slots;
}

export function resolveHostForSlot(
  startsAt: string,
  existingBookings: ExistingBooking[],
): string | null {
  const config = getBetaIntroSchedulerConfig();
  const instant = new Date(startsAt);
  if (Number.isNaN(instant.getTime())) return null;

  const parts = getZonedParts(instant, config.timezone);
  if (!isWithinBusinessHours(parts, config)) return null;
  if (parts.minute % config.slotMinutes !== 0) return null;

  const endMs = instant.getTime() + config.slotMinutes * 60 * 1000;
  if (isTimeBlockedBySharedCalendar(instant.getTime(), endMs, existingBookings, config.slotMinutes)) {
    return null;
  }

  const bookedKeys = new Set(
    existingBookings.map((b) => bookingKey(b.host_email.toLowerCase(), b.starts_at))
  );
  const hostBookingCounts = new Map<string, number>();
  for (const booking of existingBookings) {
    const host = booking.host_email.toLowerCase();
    hostBookingCounts.set(host, (hostBookingCounts.get(host) ?? 0) + 1);
  }

  return pickHostForSlot(config.hosts, instant.toISOString(), bookedKeys, hostBookingCounts);
}
