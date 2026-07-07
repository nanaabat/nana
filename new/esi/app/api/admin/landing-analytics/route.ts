import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { fetchAppAnalyticsSummary } from "@/lib/db/app-analytics";
import { fetchLandingAnalyticsSummary } from "@/lib/db/landing-analytics";
import { fetchBetaMetricsSummary } from "@/lib/db/analytics";

export async function GET(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  const url = new URL(request.url);
  const days = Number(url.searchParams.get("days") ?? "7");

  const [landing, app, beta] = await Promise.all([
    fetchLandingAnalyticsSummary(days),
    fetchAppAnalyticsSummary(days),
    fetchBetaMetricsSummary(),
  ]);

  if (!landing && !app) {
    return jsonError(request, 503, {
      code: "metrics_unavailable",
      message:
        "Analytics require SUPABASE_SERVICE_ROLE_KEY and migrations 20260618120000 + 20260630140000",
    });
  }

  return jsonOk(request, { landing, app, beta });
}
