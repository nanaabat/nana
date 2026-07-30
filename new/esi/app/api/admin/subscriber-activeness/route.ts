import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { fetchSubscriberActiveness } from "@/lib/db/subscriber-activeness";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "landing_analytics");
  if (!gate.ok) return gate.response;

  const summary = await fetchSubscriberActiveness();
  if (!summary) {
    return jsonError(request, 503, {
      code: "metrics_unavailable",
      message: "Activeness requires SUPABASE_SERVICE_ROLE_KEY",
    });
  }

  return jsonOk(request, summary);
}
