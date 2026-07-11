import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { listAdminApplicationEmails } from "@/lib/db/admin-applications";

export async function GET(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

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
