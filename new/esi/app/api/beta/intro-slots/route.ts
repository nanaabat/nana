import { jsonError, jsonOk } from "@/lib/api/http-error";
import { listOpenSlots } from "@/lib/scheduling/slot-service";
import { toPublicSlots } from "@/lib/scheduling/public-slot-view";

function parseNonNegInt(value: string | null, fallback: number): number {
  if (value == null || value === "") return fallback;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const startOffsetDays = parseNonNegInt(url.searchParams.get("startOffsetDays"), 0);
  const horizonDaysRaw = url.searchParams.get("horizonDays");
  const horizonDays =
    horizonDaysRaw == null || horizonDaysRaw === ""
      ? undefined
      : Math.max(1, parseNonNegInt(horizonDaysRaw, 7));

  const result = await listOpenSlots({
    startOffsetDays,
    ...(horizonDays != null ? { horizonDays } : {}),
  });

  if (!result.ok) {
    return jsonError(request, 503, {
      code: "not_configured",
      message: "Intro call scheduling is not configured yet",
    });
  }

  return jsonOk(request, { slots: toPublicSlots(result.slots) });
}
