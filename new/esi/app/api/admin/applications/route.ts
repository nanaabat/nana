import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { listAdminApplicationEmails } from "@/lib/db/admin-applications";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;

  try {
    const applications = await listAdminApplicationEmails(200);
    if (applications == null) {
      return jsonError(request, 503, {
        code: "not_configured",
        message: "Applications inbox is not configured (missing service role)",
      });
    }
    return jsonOk(request, {
      ok: true,
      applications,
      count: applications.length,
    });
  } catch (e) {
    console.error("[admin/applications]", e instanceof Error ? e.message : e);
    return jsonError(request, 502, {
      code: "db_error",
      message: "Could not load applications",
    });
  }
}
