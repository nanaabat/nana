import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { fetchBetaMetricsSummary } from "@/lib/db/analytics";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "beta_program");
  if (!gate.ok) return gate.response;

  const metrics = await fetchBetaMetricsSummary();
  if (!metrics) {
    return jsonError(request, 503, {
      code: "metrics_unavailable",
      message: "Metrics require SUPABASE_SERVICE_ROLE_KEY",
    });
  }

  return jsonOk(request, metrics);
}
