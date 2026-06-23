import { jsonError, jsonOk } from "@/lib/api/http-error";
import { inspectInviteCode } from "@/lib/db/invite-codes";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code")?.trim();
  if (!code) {
    return jsonError(request, 400, { code: "code_required", message: "code query param required" });
  }

  const result = await inspectInviteCode(code);
  if (!result.ok) {
    return jsonOk(request, { valid: false, reason: result.reason });
  }

  if (result.source === "env") {
    return jsonOk(request, {
      valid: true,
      complimentary: true,
      reusable: true,
    });
  }

  return jsonOk(request, {
    valid: true,
    cohort_id: result.invite.cohort_id,
    complimentary: result.complimentary,
    reusable: result.reusable,
  });
}
