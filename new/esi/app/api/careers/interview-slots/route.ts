import { jsonError, jsonOk } from "@/lib/api/http-error";
import { env } from "@/config/env";
import {
  getCareersInterviewDurationMinutes,
  listAvailableCareersInterviewSlots,
} from "@/lib/scheduling/careers-interview";
import { loadBlockingBookings } from "@/lib/scheduling/slot-service";

function formatSlot(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York",
  });
}

/** Open careers interview slots (default first-round duration = 2 hours). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const round = Math.max(1, Number.parseInt(url.searchParams.get("round") ?? "1", 10) || 1);
  const durationMinutes = getCareersInterviewDurationMinutes(round);

  let existing;
  try {
    existing = await loadBlockingBookings();
  } catch (err) {
    console.error("[careers/interview-slots] failed:", err);
    return jsonError(request, 503, {
      code: "not_configured",
      message: "Interview scheduling is not configured yet",
    });
  }

  const slots = listAvailableCareersInterviewSlots(
    existing.map((b) => ({
      host_email: b.host_email,
      starts_at: b.starts_at,
      ends_at: b.ends_at,
    })),
    new Date(),
    { startOffsetDays: 0, horizonDays: 14, durationMinutes, maxSlots: 24 },
  );

  return jsonOk(request, {
    ok: true,
    durationMinutes,
    slots: slots.map((s) => ({
      startsAt: s.startsAt,
      endsAt: s.endsAt,
      label: formatSlot(s.startsAt),
      hostName: s.hostName,
    })),
  });
}
