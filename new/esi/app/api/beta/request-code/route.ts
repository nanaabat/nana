import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { insertBetaCodeRequest } from "@/lib/db/beta-code-requests";

export async function POST(request: Request) {
  let body: { email?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const user = await getCurrentUser();
  const email = (body.email?.trim() || user?.email || "").toLowerCase();
  if (!email) {
    return jsonError(request, 400, {
      code: "email_required",
      message: "Email is required",
    });
  }

  const result = await insertBetaCodeRequest({ email, userId: user?.id });
  if (!result.ok) {
    if (result.reason === "duplicate") {
      return jsonOk(request, { ok: true, already_registered: true });
    }
    return jsonError(request, 503, {
      code: "not_configured",
      message: "Beta requests are not configured yet",
    });
  }

  return jsonOk(request, { ok: true });
}
