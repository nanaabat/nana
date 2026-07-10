import { jsonError, jsonOk } from "@/lib/api/http-error";
import { listConfirmedIntroBookings } from "@/lib/db/beta-intro-bookings";
import { isBetaIntroSchedulerConfigured } from "@/lib/scheduling/beta-intro-config";
import { listAvailableIntroSlots } from "@/lib/scheduling/beta-intro-slots";

function parseNonNegInt(value: string | null, fallback: number): number {
  if (value == null || value === "") return fallback;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export async function GET(request: Request) {
  if (!isBetaIntroSchedulerConfigured()) {
    return jsonError(request, 503, {
      code: "not_configured",
      message: "Intro call scheduling is not configured yet",
    });
  }

  const url = new URL(request.url);
  const startOffsetDays = parseNonNegInt(url.searchParams.get("startOffsetDays"), 0);
  const horizonDaysRaw = url.searchParams.get("horizonDays");
  const horizonDays =
    horizonDaysRaw == null || horizonDaysRaw === ""
      ? undefined
      : Math.max(1, parseNonNegInt(horizonDaysRaw, 7));

  try {
    let existing: Array<{ host_email: string; starts_at: string }> = [];
    try {
      const bookings = await listConfirmedIntroBookings(new Date().toISOString());
      existing = (bookings ?? []).map((b) => ({
        host_email: b.host_email,
        starts_at: b.starts_at,
      }));
    } catch (err) {
      console.error("[beta/intro-slots] bookings fetch failed:", err);
    }

    const slots = listAvailableIntroSlots(existing, new Date(), {
      startOffsetDays,
      ...(horizonDays != null ? { horizonDays } : {}),
    });
    return jsonOk(request, { slots });
  } catch (err) {
    console.error("[beta/intro-slots] failed:", err);
    return jsonError(request, 500, {
      code: "server_error",
      message: "Could not load open times",
    });
  }
}
