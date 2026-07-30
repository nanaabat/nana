import { jsonError, jsonOk } from "@/lib/api/http-error";
import {
  getHeadLeadApplicationBySignToken,
  markHeadLeadAgreementSigned,
} from "@/lib/db/head-lead-applications";
import {
  clientIpFromRequest,
  clientUserAgentFromRequest,
  recordLegalAcceptance,
} from "@/lib/db/legal-acceptances";
import { HEAD_LEAD_AGREEMENT } from "@/lib/legal/beta-program-agreements";
import { PRIVACY_POLICY, TERMS_OF_SERVICE } from "@/lib/legal/legal-docs";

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
  const alreadySigned =
    application.status === "signed" || application.status === "accepted";
  if (alreadySigned) {
    return jsonOk(request, {
      status: application.status,
      already_signed: true,
      signed_at: application.agreement_signed_at,
      agreement_version: HEAD_LEAD_AGREEMENT.version,
    });
  }
  return jsonOk(request, {
    name: application.name,
    email: application.email,
    status: application.status,
    already_signed: false,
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
    agreement_version: HEAD_LEAD_AGREEMENT.version,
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
  const result = await markHeadLeadAgreementSigned({
    token,
    agreementVersion: HEAD_LEAD_AGREEMENT.version,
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

  const email = result.application.email;
  const meta = { application_id: result.application.id };
  await Promise.all([
    recordLegalAcceptance({
      email,
      docSlug: HEAD_LEAD_AGREEMENT.slug,
      docVersion: HEAD_LEAD_AGREEMENT.version,
      source: "head_lead_sign",
      ip,
      userAgent,
      metadata: meta,
    }),
    recordLegalAcceptance({
      email,
      docSlug: TERMS_OF_SERVICE.slug,
      docVersion: TERMS_OF_SERVICE.version,
      source: "head_lead_sign",
      ip,
      userAgent,
      metadata: meta,
    }),
    recordLegalAcceptance({
      email,
      docSlug: PRIVACY_POLICY.slug,
      docVersion: PRIVACY_POLICY.version,
      source: "head_lead_sign",
      ip,
      userAgent,
      metadata: meta,
    }),
  ]);

  return jsonOk(request, {
    ok: true,
    status: result.application.status,
    signed_at: result.application.agreement_signed_at,
    agreement_version: HEAD_LEAD_AGREEMENT.version,
  });
}
