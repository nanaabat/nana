import { jsonError, jsonOk } from "@/lib/api/http-error";
import { listConfirmedIntroBookings } from "@/lib/db/beta-intro-bookings";
import { isBetaIntroSchedulerConfigured } from "@/lib/scheduling/beta-intro-config";
import { listAvailableIntroSlots } from "@/lib/scheduling/beta-intro-slots";

export async function GET(request: Request) {
  if (!isBetaIntroSchedulerConfigured()) {
    return jsonError(request, 503, {
      code: "not_configured",
      message: "Intro call scheduling is not configured yet",
    });
  }

  const bookings = await listConfirmedIntroBookings(new Date().toISOString());
  const existing = bookings ?? [];

  const slots = listAvailableIntroSlots(
    existing.map((b) => ({ host_email: b.host_email, starts_at: b.starts_at }))
  );

  return jsonOk(request, { slots });
}
