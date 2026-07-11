import { env } from "@/config/env";
import {
  getBetaIntroSchedulerConfig,
  hostDisplayName,
  type BetaIntroSchedulerConfig,
} from "@/lib/scheduling/beta-intro-config";
import {
  calendarDayStartUtc,
  getZonedParts,
  type BetaIntroSlot,
} from "@/lib/scheduling/beta-intro-slots";

function parseIntEnv(value: string | undefined, fallback: number): number {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) ? n : fallback;
}

/** First interview default 2 hours; later rounds 60–90. */
export function getCareersInterviewDurationMinutes(roundNumber: number): number {
  if (roundNumber <= 1) {
    return Math.min(
      480,
      Math.max(60, parseIntEnv(env.ESI_CAREERS_INTERVIEW_1_MINUTES, 120)),
    );
  }
  return Math.min(
    480,
    Math.max(30, parseIntEnv(env.ESI_CAREERS_INTERVIEW_LATER_MINUTES, 60)),
  );
}

type BookingSpan = {
  host_email: string;
  starts_at: string;
  ends_at?: string | null;
};

function bookingEndMs(b: BookingSpan, fallbackMinutes: number): number {
  if (b.ends_at) {
    const end = new Date(b.ends_at).getTime();
    if (Number.isFinite(end)) return end;
  }
  return new Date(b.starts_at).getTime() + fallbackMinutes * 60 * 1000;
}

function overlaps(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
): boolean {
  return startA < endB && endA > startB;
}

function isWithinHours(
  parts: { weekday: number; hour: number; minute: number },
  config: BetaIntroSchedulerConfig,
  durationMinutes: number,
): boolean {
  if (!config.weekdays.includes(parts.weekday)) return false;
  const startMins = config.startHour * 60;
  const endMins = config.endHour * 60;
  const slotStart = parts.hour * 60 + parts.minute;
  const slotEnd = slotStart + durationMinutes;
  return slotStart >= startMins && slotEnd <= endMins;
}

/**
 * Open careers interview slots with configurable duration and overlap-aware
 * conflict checks against existing bookings (including longer careers blocks).
 */
export function listAvailableCareersInterviewSlots(
  existingBookings: BookingSpan[],
  now = new Date(),
  options?: {
    startOffsetDays?: number;
    horizonDays?: number;
    durationMinutes?: number;
    maxSlots?: number;
  },
): BetaIntroSlot[] {
  const config = getBetaIntroSchedulerConfig();
  if (!config.hosts.length) return [];

  const durationMinutes = options?.durationMinutes ?? getCareersInterviewDurationMinutes(1);
  const stepMinutes = Math.min(durationMinutes, config.slotMinutes || 60);
  const stepMs = stepMinutes * 60 * 1000;
  const durationMs = durationMinutes * 60 * 1000;
  const fallbackExistingMinutes = config.slotMinutes || 60;

  const startOffsetDays = Math.max(0, options?.startOffsetDays ?? 0);
  const horizonDays = Math.max(1, options?.horizonDays ?? Math.max(14, config.horizonDays));
  const maxSlots = options?.maxSlots ?? Math.min(config.maxSlots, 48);

  const windowStart = calendarDayStartUtc(now, startOffsetDays, config.timezone);
  const horizonEnd = calendarDayStartUtc(now, startOffsetDays + horizonDays, config.timezone);
  const minLeadMs = 2 * 60 * 60 * 1000;

  let t =
    startOffsetDays > 0
      ? windowStart.getTime()
      : Math.max(windowStart.getTime(), now.getTime() + minLeadMs);
  t = Math.floor(t / 60_000) * 60_000;

  for (let i = 0; i < stepMinutes; i++) {
    const parts = getZonedParts(new Date(t), config.timezone);
    if (parts.minute % stepMinutes === 0) break;
    t += 60_000;
  }

  const hostBookingCounts = new Map<string, number>();
  for (const booking of existingBookings) {
    const host = booking.host_email.toLowerCase();
    hostBookingCounts.set(host, (hostBookingCounts.get(host) ?? 0) + 1);
  }

  const slots: BetaIntroSlot[] = [];
  const claimed: Array<{ host: string; start: number; end: number }> = [];

  for (; t < horizonEnd.getTime(); t += stepMs) {
    const instant = new Date(t);
    const parts = getZonedParts(instant, config.timezone);
    if (parts.minute % stepMinutes !== 0) continue;
    if (!isWithinHours(parts, config, durationMinutes)) continue;

    const startMs = instant.getTime();
    const endMs = startMs + durationMs;

    const availableHosts = config.hosts
      .filter((host) => {
        const hostLower = host.toLowerCase();
        for (const b of existingBookings) {
          if (b.host_email.toLowerCase() !== hostLower) continue;
          const bStart = new Date(b.starts_at).getTime();
          const bEnd = bookingEndMs(b, fallbackExistingMinutes);
          if (overlaps(startMs, endMs, bStart, bEnd)) return false;
        }
        for (const c of claimed) {
          if (c.host !== hostLower) continue;
          if (overlaps(startMs, endMs, c.start, c.end)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const diff =
          (hostBookingCounts.get(a.toLowerCase()) ?? 0) -
          (hostBookingCounts.get(b.toLowerCase()) ?? 0);
        if (diff !== 0) return diff;
        return a.localeCompare(b);
      });

    const hostEmail = availableHosts[0];
    if (!hostEmail) continue;

    const hostLower = hostEmail.toLowerCase();
    hostBookingCounts.set(hostLower, (hostBookingCounts.get(hostLower) ?? 0) + 1);
    claimed.push({ host: hostLower, start: startMs, end: endMs });

    slots.push({
      startsAt: instant.toISOString(),
      endsAt: new Date(endMs).toISOString(),
      hostEmail,
      hostName: hostDisplayName(hostEmail),
    });

    if (slots.length >= maxSlots) break;
  }

  return slots;
}
