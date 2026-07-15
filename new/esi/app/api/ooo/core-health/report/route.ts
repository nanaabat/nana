import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import {
  reportOooCoreStatus,
  tierFromCoreEndpoint,
  type CoreHealthStatus,
} from "@/lib/ooo/core-watchdog";

/**
 * CAD hosts report Core reachability so the ESI team is paged immediately
 * (deduped with the cron watchdog). Does not require Core to be up.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  let body: {
    status?: string;
    endpoint?: string;
    detail?: string;
    connector?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const statusRaw = body.status?.trim().toLowerCase();
  const status: CoreHealthStatus | null =
    statusRaw === "down" || statusRaw === "up" ? statusRaw : null;
  if (!status) {
    return jsonError(request, 400, {
      code: "invalid_status",
      message: "status must be up or down",
    });
  }

  const endpoint = typeof body.endpoint === "string" ? body.endpoint.trim() : "";
  const tier = tierFromCoreEndpoint(endpoint);
  if (!tier) {
    return jsonError(request, 400, {
      code: "unknown_endpoint",
      message: "endpoint must be ooo-esi-test or ooo-esi-main",
    });
  }

  const result = await reportOooCoreStatus({
    tier,
    status,
    endpoint,
    detail: typeof body.detail === "string" ? body.detail : null,
    source: body.connector?.trim() || "rhino",
    reporterUserId: user.id,
  });

  return jsonOk(request, { ok: true, changed: result.changed, todo_id: result.todoId });
}
