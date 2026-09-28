import { getZonedParts, zonedWallTimeToUtc } from "@/lib/scheduling/beta-intro-slots";

export const MEET_DOUD_TIME_ZONE = "America/New_York";
export const MEET_DOUD_MINUTES = 30;
const START_HOUR = 10;
const END_HOUR = 17;
const HORIZON_DAYS = 21;

export type MeetDoudSlot = {
  startsAt: string;
  endsAt: string;
};

function dayKey(parts: { year: number; month: number; day: number }): string {
  const month = String(parts.month).padStart(2, "0");
  const day = String(parts.day).padStart(2, "0");
  return `${parts.year}-${month}-${day}`;
}

/** Weekday slots, 10:00 to 16:30 Eastern, 30 minutes, skipping times already taken. */
export function listMeetDoudSlots(now = new Date(), takenStarts: string[] = []): MeetDoudSlot[] {
  const taken = new Set(
    takenStarts
      .map((iso) => new Date(iso).getTime())
      .filter((ms) => Number.isFinite(ms)),
  );
  const today = getZonedParts(now, MEET_DOUD_TIME_ZONE);
  const slots: MeetDoudSlot[] = [];

  for (let offset = 0; offset < HORIZON_DAYS; offset += 1) {
    const cursor = zonedWallTimeToUtc(today.year, today.month, today.day + offset, 0, 0, MEET_DOUD_TIME_ZONE);
    const parts = getZonedParts(cursor, MEET_DOUD_TIME_ZONE);
    if (parts.weekday === 0 || parts.weekday === 6) continue;

    for (let minutes = START_HOUR * 60; minutes + MEET_DOUD_MINUTES <= END_HOUR * 60; minutes += MEET_DOUD_MINUTES) {
      const start = zonedWallTimeToUtc(
        parts.year,
        parts.month,
        parts.day,
        Math.floor(minutes / 60),
        minutes % 60,
        MEET_DOUD_TIME_ZONE,
      );
      if (start.getTime() <= now.getTime()) continue;
      if (taken.has(start.getTime())) continue;
      const end = new Date(start.getTime() + MEET_DOUD_MINUTES * 60 * 1000);
      slots.push({ startsAt: start.toISOString(), endsAt: end.toISOString() });
    }
  }

  return slots;
}

export function meetDoudDayKey(iso: string): string {
  return dayKey(getZonedParts(new Date(iso), MEET_DOUD_TIME_ZONE));
}

export function isOfferedMeetDoudSlot(startsAt: string, now = new Date(), takenStarts: string[] = []): boolean {
  const target = new Date(startsAt).getTime();
  if (!Number.isFinite(target)) return false;
  return listMeetDoudSlots(now, takenStarts).some((slot) => new Date(slot.startsAt).getTime() === target);
}
