import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { deleteWaitlistSignup, listWaitlistSignups } from "@/lib/db/waitlist";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;

  try {
    const listed = await listWaitlistSignups();
    if (listed == null) {
      return jsonError(request, 503, {
        code: "not_configured",
        message: "Waitlist is not configured (missing service role)",
      });
    }
    return jsonOk(request, {
      ok: true,
      signups: listed.signups,
      count: listed.signups.length,
      total: listed.total,
    });
  } catch (error) {
    console.error("[admin/waitlist] list failed", error instanceof Error ? error.message : error);
    return jsonError(request, 502, {
      code: "db_error",
      message: "Could not load waitlist signups",
    });
  }
}

export async function DELETE(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const id = typeof record.id === "string" ? record.id.trim() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return jsonError(request, 400, { code: "invalid_id", message: "A valid signup id is required" });
  }

  const result = await deleteWaitlistSignup(id);
  if (!result.ok) {
    if (result.reason === "not_found") {
      return jsonError(request, 404, { code: "not_found", message: "Signup not found" });
    }
    return jsonError(request, result.reason === "not_configured" ? 503 : 502, {
      code: result.reason,
      message:
        result.reason === "not_configured"
          ? "Waitlist is not configured (missing service role)"
          : "Could not delete waitlist signup",
    });
  }
  return jsonOk(request, { ok: true });
}
