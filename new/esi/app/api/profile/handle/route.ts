import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import {
  isProfileHandleAvailable,
  isValidProfileHandle,
  normalizeProfileHandle,
} from "@/lib/db/profiles";
import { isReservedBrandHandle } from "@/lib/profile/reserved-brand-profiles";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("handle") ?? "";
  const handle = normalizeProfileHandle(raw);

  if (!handle) {
    return jsonOk(request, { handle: "", available: false, reason: "empty" as const });
  }

  if (isReservedBrandHandle(handle)) {
    return jsonOk(request, { handle, available: false, reason: "taken" as const });
  }

  if (!isValidProfileHandle(handle)) {
    return jsonOk(request, {
      handle,
      available: false,
      reason: "invalid" as const,
    });
  }

  try {
    const user = await getCurrentUser();
    const available = await isProfileHandleAvailable(handle, user?.id);
    return jsonOk(request, {
      handle,
      available,
      reason: available ? ("ok" as const) : ("taken" as const),
    });
  } catch (e) {
    return jsonError(request, 503, {
      code: "handle_check_failed",
      message: e instanceof Error ? e.message : "Could not check handle",
    });
  }
}
