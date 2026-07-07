import { jsonOk } from "@/lib/api/http-error";
import { inspectInviteCode } from "@/lib/db/invite-codes";

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code")?.trim() ?? "";

  if (!code) {
    return jsonOk(request, { valid: false, reason: "missing" });
  }

  const inspection = await inspectInviteCode(code);

  if (!inspection.ok) {
    return jsonOk(request, {
      valid: false,
      reason: inspection.reason,
    });
  }

  return jsonOk(request, {
    valid: true,
    complimentary: inspection.complimentary,
    reusable: inspection.reusable,
  });
}
