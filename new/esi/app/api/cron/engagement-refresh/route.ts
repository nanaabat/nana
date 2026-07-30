import { jsonError, jsonOk } from "@/lib/api/http-error";
import { verifyCronSecret } from "@/lib/issues/form-token";
import { refreshAllEngagementSnapshots } from "@/lib/db/beta-engagement";

async function run(request: Request) {
  if (!verifyCronSecret(request)) {
    return jsonError(request, 401, { code: "unauthorized", message: "Invalid cron secret" });
  }
  try {
    const result = await refreshAllEngagementSnapshots();
    return jsonOk(request, { ok: true, refreshed: result.count });
  } catch (e) {
    return jsonError(request, 500, {
      code: "refresh_failed",
      message: e instanceof Error ? e.message : "Refresh failed",
    });
  }
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
