import { jsonError, jsonOk } from "@/lib/api/http-error";
import {
  getHeadLeadApplicationBySignToken,
  markHeadLeadAgreementSigned,
} from "@/lib/db/head-lead-applications";

/** Public: look up / sign Head Lead payment agreement via emailed token. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token")?.trim() ?? "";
  if (!token) {
    return jsonError(request, 400, { code: "missing_token", message: "Sign token required" });
  }
  const application = await getHeadLeadApplicationBySignToken(token);
  if (!application) {
    return jsonError(request, 404, { code: "not_found", message: "Invalid or expired sign link" });
  }
  return jsonOk(request, {
    name: application.name,
    email: application.email,
    status: application.status,
    already_signed: application.status === "signed" || application.status === "accepted",
    signed_at: application.agreement_signed_at,
    pay_cents_per_recruit: application.agreed_pay_cents_per_recruit,
    pay_dollars_per_tester:
      application.agreed_pay_cents_per_recruit != null
        ? application.agreed_pay_cents_per_recruit / 100
        : null,
    example_10_testers_cents:
      application.agreed_pay_cents_per_recruit != null
        ? application.agreed_pay_cents_per_recruit * 10
        : null,
  });
}

export async function POST(request: Request) {
  let body: { token?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }
  const token = body.token?.trim() ?? "";
  if (!token) {
    return jsonError(request, 400, { code: "missing_token", message: "Sign token required" });
  }

  const result = await markHeadLeadAgreementSigned({ token });
  if (!result.ok) {
    if (result.reason === "already_signed") {
      return jsonOk(request, { ok: true, already_signed: true });
    }
    return jsonError(request, result.reason === "not_found" ? 404 : 409, {
      code: result.reason,
      message:
        result.reason === "not_found"
          ? "Invalid or expired sign link"
          : result.detail ?? "Could not record signature",
    });
  }

  return jsonOk(request, {
    ok: true,
    status: result.application.status,
    signed_at: result.application.agreement_signed_at,
  });
}
