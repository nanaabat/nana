import { jsonError, jsonOk } from "@/lib/api/http-error";
import {
  getBetaCodeRequestBySignToken,
  markBetaAgreementSigned,
} from "@/lib/db/beta-code-requests";

/** Public: look up / sign Beta Program Agreement via emailed token. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token")?.trim() ?? "";
  if (!token) {
    return jsonError(request, 400, { code: "missing_token", message: "Sign token required" });
  }
  const requestRow = await getBetaCodeRequestBySignToken(token);
  if (!requestRow) {
    return jsonError(request, 404, { code: "not_found", message: "Invalid or expired sign link" });
  }
  return jsonOk(request, {
    name: requestRow.name,
    email: requestRow.email,
    status: requestRow.status,
    already_signed: requestRow.status === "signed" || requestRow.status === "accepted",
    signed_at: requestRow.agreement_signed_at ?? null,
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

  const result = await markBetaAgreementSigned({ token });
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
    status: result.request.status,
    signed_at: result.request.agreement_signed_at,
  });
}