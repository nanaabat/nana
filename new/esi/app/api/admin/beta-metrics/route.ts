import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { isAdminEmail } from "@/lib/billing/admin";
import { fetchBetaMetricsSummary } from "@/lib/db/analytics";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user?.email || !isAdminEmail(user.email)) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  const metrics = await fetchBetaMetricsSummary();
  if (!metrics) {
    return jsonError(request, 503, {
      code: "metrics_unavailable",
      message: "Metrics require SUPABASE_SERVICE_ROLE_KEY",
    });
  }

  return jsonOk(request, metrics);
}
