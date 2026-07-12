import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { fetchAppAnalyticsSummary } from "@/lib/db/app-analytics";
import { fetchLandingAnalyticsSummary } from "@/lib/db/landing-analytics";
import { fetchBetaMetricsSummary } from "@/lib/db/analytics";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "landing_analytics");
  if (!gate.ok) return gate.response;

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
