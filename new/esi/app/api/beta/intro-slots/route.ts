import { jsonError, jsonOk } from "@/lib/api/http-error";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { withSupabaseTimeout } from "@/lib/db/supabase-timeout";
import { listOpenSlots } from "@/lib/scheduling/slot-service";
import { toPublicSlots } from "@/lib/scheduling/public-slot-view";

export const maxDuration = 60;

const LIST_SLOTS_TIMEOUT_MS = 12_000;

function parseNonNegInt(value: string | null, fallback: number): number {
  if (value == null || value === "") return fallback;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export const GET = withApiHandler("beta/intro-slots", async (request) => {
  const url = new URL(request.url);
  const startOffsetDays = parseNonNegInt(url.searchParams.get("startOffsetDays"), 0);
  const horizonDaysRaw = url.searchParams.get("horizonDays");
  const horizonDays =
    horizonDaysRaw == null || horizonDaysRaw === ""
      ? undefined
      : Math.max(1, parseNonNegInt(horizonDaysRaw, 7));

  let result: Awaited<ReturnType<typeof listOpenSlots>>;
  try {
    result = await withSupabaseTimeout(
      "beta/intro-slots.listOpenSlots",
      listOpenSlots({
        startOffsetDays,
        ...(horizonDays != null ? { horizonDays } : {}),
      }),
      LIST_SLOTS_TIMEOUT_MS,
    );
  } catch {
    return jsonError(request, 503, {
      code: "slots_unavailable",
      message: "Intro call scheduling is temporarily unavailable",
    });
  }

  if (!result.ok) {
    return jsonError(request, 503, {
      code: "not_configured",
      message: "Intro call scheduling is not configured yet",
    });
  }

  return jsonOk(request, { slots: toPublicSlots(result.slots) });
});
