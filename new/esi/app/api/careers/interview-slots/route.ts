import { jsonError, jsonOk } from "@/lib/api/http-error";
import { listConfirmedIntroBookings } from "@/lib/db/beta-intro-bookings";
import { listAvailableIntroSlots } from "@/lib/scheduling/beta-intro-slots";
import { env } from "@/config/env";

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

/** Open interview slots (shared host calendar). */
export async function GET(request: Request) {
  const existing = await listConfirmedIntroBookings(new Date().toISOString());
  if (!existing) {
    return jsonError(request, 503, {
      code: "not_configured",
      message: "Interview scheduling is not configured yet",
    });
  }

  const slots = listAvailableIntroSlots(
    existing.map((b) => ({ host_email: b.host_email, starts_at: b.starts_at })),
    new Date(),
    { startOffsetDays: 0, horizonDays: 14 },
  ).slice(0, 24);

  return jsonOk(request, {
    ok: true,
    slots: slots.map((s) => ({
      startsAt: s.startsAt,
      endsAt: s.endsAt,
      label: formatSlot(s.startsAt),
      hostName: s.hostName,
    })),
  });
}
