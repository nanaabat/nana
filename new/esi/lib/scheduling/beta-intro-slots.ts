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

export function listAvailableIntroSlots(
  existingBookings: Array<{ host_email: string; starts_at: string }>,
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
  const windowStart = new Date(now.getTime() + startOffsetDays * 24 * 60 * 60 * 1000);
  const horizonEnd = new Date(windowStart.getTime() + horizonDays * 24 * 60 * 60 * 1000);
  const stepMs = config.slotMinutes * 60 * 1000;
  const minLeadMs = 2 * 60 * 60 * 1000;
  let t = Math.max(windowStart.getTime(), now.getTime() + minLeadMs);
  t = Math.floor(t / 60_000) * 60_000;

  // Snap to the next slot boundary in the configured timezone.
  for (let i = 0; i < config.slotMinutes; i++) {
    const parts = getZonedParts(new Date(t), config.timezone);
    if (parts.minute % config.slotMinutes === 0) break;
    t += 60_000;
  }

  const slots: BetaIntroSlot[] = [];
  const seenStarts = new Set<string>();

  for (; t <= horizonEnd.getTime(); t += stepMs) {
    const instant = new Date(t);
    const parts = getZonedParts(instant, config.timezone);
    if (parts.minute % config.slotMinutes !== 0) continue;
    if (!isWithinBusinessHours(parts, config)) continue;

    const startsAt = instant.toISOString();
    if (seenStarts.has(startsAt)) continue;

    const hostEmail = pickHostForSlot(config.hosts, startsAt, bookedKeys, hostBookingCounts);
    if (!hostEmail) continue;

    seenStarts.add(startsAt);
    bookedKeys.add(bookingKey(hostEmail, startsAt));

    slots.push({
      startsAt,
      endsAt: new Date(instant.getTime() + stepMs).toISOString(),
      hostEmail,
      hostName: hostDisplayName(hostEmail),
    });

    if (slots.length >= config.maxSlots) break;
  }

  return slots;
}

export function resolveHostForSlot(
  startsAt: string,
  existingBookings: Array<{ host_email: string; starts_at: string }>
): string | null {
  const config = getBetaIntroSchedulerConfig();
  const instant = new Date(startsAt);
  if (Number.isNaN(instant.getTime())) return null;

  const parts = getZonedParts(instant, config.timezone);
  if (!isWithinBusinessHours(parts, config)) return null;
  if (parts.minute % config.slotMinutes !== 0) return null;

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
