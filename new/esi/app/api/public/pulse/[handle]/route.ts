import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { getPublicPulseSummary } from "@/lib/db/public-pulse";
import { getProfileByHandle } from "@/lib/db/profiles";

type RouteContext = { params: Promise<{ handle: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { handle } = await context.params;
  if (!handle?.trim()) {
    return jsonError(request, 400, { code: "handle_required", message: "Handle required" });
  }

  try {
    const row = await getProfileByHandle(handle);
    if (!row) {
      return jsonError(request, 404, { code: "not_found", message: "Profile not found" });
    }

    const user = await getCurrentUser();
    const isOwner = user?.id === row.user_id;

    if (!row.pulse_public && !isOwner) {
      return jsonOk(request, { enabled: false, pulse: null });
    }

    const pulse = await getPublicPulseSummary(row.user_id);
    return jsonOk(request, { enabled: row.pulse_public || isOwner, pulse });
  } catch (e) {
    return jsonError(request, 503, {
      code: "public_pulse_failed",
      message: e instanceof Error ? e.message : "Could not load pulse",
    });
  }
}
