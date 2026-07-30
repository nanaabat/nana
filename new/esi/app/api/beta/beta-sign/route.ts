import { jsonError, jsonOk } from "@/lib/api/http-error";
import {
  getBetaCodeRequestBySignToken,
  markBetaAgreementSigned,
} from "@/lib/db/beta-code-requests";
import {
  clientIpFromRequest,
  clientUserAgentFromRequest,
  recordLegalAcceptance,
} from "@/lib/db/legal-acceptances";
import { BETA_AGREEMENT } from "@/lib/legal/beta-program-agreements";
import { PRIVACY_POLICY, TERMS_OF_SERVICE } from "@/lib/legal/legal-docs";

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
  const alreadySigned =
    requestRow.status === "signed" || requestRow.status === "accepted";
  if (alreadySigned) {
    return jsonOk(request, {
      status: requestRow.status,
      already_signed: true,
      signed_at: requestRow.agreement_signed_at ?? null,
      agreement_version: BETA_AGREEMENT.version,
    });
  }
  return jsonOk(request, {
    name: requestRow.name,
    email: requestRow.email,
    status: requestRow.status,
    already_signed: false,
    signed_at: null,
    agreement_version: BETA_AGREEMENT.version,
  });
}

export async function POST(request: Request) {
  let body: { token?: string; accepted?: boolean };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }
  const token = body.token?.trim() ?? "";
  if (!token) {
    return jsonError(request, 400, { code: "missing_token", message: "Sign token required" });
  }
  if (!body.accepted) {
    return jsonError(request, 400, {
      code: "acceptance_required",
      message: "You must accept the terms before submitting",
    });
  }

  const ip = clientIpFromRequest(request);
  const userAgent = clientUserAgentFromRequest(request);
  const result = await markBetaAgreementSigned({
    token,
    agreementVersion: BETA_AGREEMENT.version,
    ip,
    userAgent,
  });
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

  const email = result.request.email;
  const meta = { request_id: result.request.id };
  await Promise.all([
    recordLegalAcceptance({
      email,
      docSlug: BETA_AGREEMENT.slug,
      docVersion: BETA_AGREEMENT.version,
      source: "beta_sign",
      ip,
      userAgent,
      metadata: meta,
    }),
    recordLegalAcceptance({
      email,
      docSlug: TERMS_OF_SERVICE.slug,
      docVersion: TERMS_OF_SERVICE.version,
      source: "beta_sign",
      ip,
      userAgent,
      metadata: meta,
    }),
    recordLegalAcceptance({
      email,
      docSlug: PRIVACY_POLICY.slug,
      docVersion: PRIVACY_POLICY.version,
      source: "beta_sign",
      ip,
      userAgent,
      metadata: meta,
    }),
  ]);

  return jsonOk(request, {
    ok: true,
    status: result.request.status,
    signed_at: result.request.agreement_signed_at,
    agreement_version: BETA_AGREEMENT.version,
  });
}
