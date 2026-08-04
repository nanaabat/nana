import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import {
  clientIpFromRequest,
  clientUserAgentFromRequest,
  recordLegalAcceptance,
} from "@/lib/db/legal-acceptances";
import {
  getOpenTempEngineerByEmail,
  getTempEngineerBySignToken,
  markTempEngineerSigned,
} from "@/lib/db/temporary-engineer-access";
import {
  COMPANY_LEGAL_NAME,
  TEMP_ENGINEER_AGREEMENT,
} from "@/lib/legal/beta-program-agreements";
import { PRIVACY_POLICY, TERMS_OF_SERVICE } from "@/lib/legal/legal-docs";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user?.email || !user.id) {
    return jsonError(request, 401, {
      code: "sign_in_required",
      message: "Sign in to view and sign this agreement",
    });
  }

  const url = new URL(request.url);
  const token = url.searchParams.get("token")?.trim() || "";
  const email = user.email.trim().toLowerCase();

  let row = token ? await getTempEngineerBySignToken(token) : null;
  if (!row) {
    row = await getOpenTempEngineerByEmail(email);
  }
  if (!row) {
    return jsonError(request, 404, {
      code: "not_found",
      message: "No temporary engineer invite for this account",
    });
  }
  if (row.email !== email) {
    return jsonError(request, 403, {
      code: "email_mismatch",
      message: `Sign in as ${row.email} to sign this agreement`,
    });
  }

  return jsonOk(request, {
    ok: true,
    name: row.name,
    email: row.email,
    status: row.status,
    already_signed: Boolean(row.agreement_signed_at) && row.status === "active",
    signed_at: row.agreement_signed_at,
    access_start_at: row.access_start_at,
    access_end_at: row.access_end_at,
    systems_in_scope: row.systems_in_scope,
    scope_notes: row.scope_notes,
    compensation_summary: row.compensation_summary,
    github_username: row.github_username,
    agreement_version: TEMP_ENGINEER_AGREEMENT.version,
    company: COMPANY_LEGAL_NAME,
    needs_token: row.status === "invited" && !token && !row.agreement_sign_token,
    has_token: Boolean(token) || Boolean(row.agreement_sign_token),
    token_required: row.status === "invited",
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user?.email || !user.id) {
    return jsonError(request, 401, {
      code: "sign_in_required",
      message: "Sign in to sign this agreement",
    });
  }

  let body: { token?: string; accepted?: boolean };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }
  if (!body.accepted) {
    return jsonError(request, 400, {
      code: "acceptance_required",
      message: "Check that you accept the agreement before submitting",
    });
  }

  const token = body.token?.trim() || "";
  if (!token) {
    return jsonError(request, 400, {
      code: "token_required",
      message: "Open your personal sign link from email to submit",
    });
  }

  const email = user.email.trim().toLowerCase();
  const result = await markTempEngineerSigned({
    token,
    userId: user.id,
    email,
    agreementVersion: TEMP_ENGINEER_AGREEMENT.version,
    ip: clientIpFromRequest(request),
    userAgent: clientUserAgentFromRequest(request),
  });

  if (!result.ok) {
    const status =
      result.reason === "email_mismatch"
        ? 403
        : result.reason === "terminated"
          ? 409
          : result.reason === "not_found"
            ? 404
            : 502;
    return jsonError(request, status, {
      code: result.reason,
      message:
        result.detail ??
        (result.reason === "email_mismatch"
          ? "Sign in with the invited email address"
          : "Could not record signature"),
    });
  }

  if (!result.already_signed) {
    const ip = clientIpFromRequest(request);
    const ua = clientUserAgentFromRequest(request);
    await recordLegalAcceptance({
      userId: user.id,
      email,
      docSlug: TEMP_ENGINEER_AGREEMENT.slug,
      docVersion: TEMP_ENGINEER_AGREEMENT.version,
      source: "temp_engineer_sign",
      ip,
      userAgent: ua,
      metadata: { access_id: result.row.id },
    });
    await recordLegalAcceptance({
      userId: user.id,
      email,
      docSlug: TERMS_OF_SERVICE.slug,
      docVersion: TERMS_OF_SERVICE.version,
      source: "temp_engineer_sign",
      ip,
      userAgent: ua,
    });
    await recordLegalAcceptance({
      userId: user.id,
      email,
      docSlug: PRIVACY_POLICY.slug,
      docVersion: PRIVACY_POLICY.version,
      source: "temp_engineer_sign",
      ip,
      userAgent: ua,
    });
  }

  // If Legal already marked OOO models, activate the complimentary seat now that they signed in.
  if (result.row.ooo_models_granted_at) {
    try {
      const { grantTempEngineerOooSeat } = await import("@/lib/billing/grant-temp-engineer-ooo");
      await grantTempEngineerOooSeat({
        email,
        accessEndAt: result.row.access_end_at,
      });
    } catch (err) {
      console.error("[temp-engineer/sign] ooo seat grant failed", err);
    }
  }

  return jsonOk(request, {
    ok: true,
    already_signed: Boolean(result.already_signed),
    status: result.row.status,
    signed_at: result.row.agreement_signed_at,
    portal_href: "/engineer",
  });
}
