import {
  ensureBetaAgreementSignReady,
  getBetaCodeRequestByEmail,
  markBetaAgreementSigned,
  type BetaCodeRequestRow,
} from "@/lib/db/beta-code-requests";
import {
  clientIpFromRequest,
  clientUserAgentFromRequest,
  recordLegalAcceptance,
} from "@/lib/db/legal-acceptances";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { BETA_AGREEMENT } from "@/lib/legal/beta-program-agreements";
import { PRIVACY_POLICY, TERMS_OF_SERVICE } from "@/lib/legal/legal-docs";

export type BetaAgreementStatus =
  | "signed"
  | "pending"
  | "not_started"
  | "accepted_unsigned"
  | "unavailable";

export type BetaAgreementSnapshot = {
  status: BetaAgreementStatus;
  signed_at: string | null;
  agreement_version: string;
  current_version: string;
  request_id: string | null;
  request_status: string | null;
  doc_href: string;
  db_status: "ready" | "missing" | "unconfigured";
};

function isMissingRelation(message: string): boolean {
  return /beta_code_requests|relation|does not exist|could not find the table/i.test(message);
}

export async function getBetaAgreementDbStatus(): Promise<
  "ready" | "missing" | "unconfigured"
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return "unconfigured";
  const { error } = await admin.from("beta_code_requests").select("id").limit(1);
  if (error) {
    if (isMissingRelation(error.message)) return "missing";
    return "missing";
  }
  return "ready";
}

function snapshotFromRequest(
  request: BetaCodeRequestRow | null,
  dbStatus: "ready" | "missing" | "unconfigured",
): BetaAgreementSnapshot {
  const base = {
    agreement_version: request?.agreement_version ?? BETA_AGREEMENT.version,
    current_version: BETA_AGREEMENT.version,
    request_id: request?.id ?? null,
    request_status: request?.status ?? null,
    doc_href: BETA_AGREEMENT.href,
    db_status: dbStatus,
  };
  if (!request) {
    return {
      ...base,
      status: dbStatus === "ready" ? "not_started" : "unavailable",
      signed_at: null,
    };
  }
  if (request.agreement_signed_at || request.status === "signed" || request.status === "accepted") {
    if (request.status === "accepted" && !request.agreement_signed_at) {
      return {
        ...base,
        status: "accepted_unsigned",
        signed_at: null,
      };
    }
    return {
      ...base,
      status: "signed",
      signed_at: request.agreement_signed_at ?? request.processed_at ?? null,
    };
  }
  if (request.status === "pending" || request.status === "agreement_sent") {
    return {
      ...base,
      status: "pending",
      signed_at: null,
    };
  }
  return {
    ...base,
    status: "pending",
    signed_at: null,
  };
}

export async function getAgreementSnapshotForEmail(
  email: string,
): Promise<BetaAgreementSnapshot> {
  const dbStatus = await getBetaAgreementDbStatus();
  if (dbStatus !== "ready") {
    return snapshotFromRequest(null, dbStatus);
  }
  try {
    const request = await getBetaCodeRequestByEmail(email);
    return snapshotFromRequest(request, dbStatus);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (isMissingRelation(message)) return snapshotFromRequest(null, "missing");
    throw e;
  }
}

/** Sign beta agreement for the authenticated user (server-side token, no email link). */
export async function signBetaAgreementInApp(params: {
  email: string;
  name?: string | null;
  userId?: string | null;
  request: Request;
}): Promise<
  | { ok: true; snapshot: BetaAgreementSnapshot; already_signed?: boolean }
  | { ok: false; reason: string; detail?: string }
> {
  const email = params.email.trim().toLowerCase();
  if (!email) return { ok: false, reason: "email_required" };

  const existing = await getAgreementSnapshotForEmail(email);
  if (existing.status === "signed") {
    return { ok: true, snapshot: existing, already_signed: true };
  }
  if (existing.db_status !== "ready") {
    return { ok: false, reason: "db_unavailable", detail: existing.db_status };
  }

  const ready = await ensureBetaAgreementSignReady({
    email,
    name: params.name,
  });
  if (!ready.ok) {
    if (ready.reason === "already_accepted") {
      // Legacy accepted without signature: record legal acceptance + stamp row.
      const stamped = await stampAcceptedAgreement({
        email,
        userId: params.userId,
        request: params.request,
      });
      if (!stamped.ok) return stamped;
      return { ok: true, snapshot: await getAgreementSnapshotForEmail(email) };
    }
    return { ok: false, reason: ready.reason, detail: ready.detail };
  }

  const ip = clientIpFromRequest(params.request);
  const userAgent = clientUserAgentFromRequest(params.request);
  const signed = await markBetaAgreementSigned({
    token: ready.signToken,
    agreementVersion: BETA_AGREEMENT.version,
    ip,
    userAgent,
  });

  if (!signed.ok) {
    if (signed.reason === "already_signed") {
      return {
        ok: true,
        snapshot: await getAgreementSnapshotForEmail(email),
        already_signed: true,
      };
    }
    return { ok: false, reason: signed.reason, detail: signed.detail };
  }

  const meta = { request_id: signed.request.id, source: "beta_hub" };
  await Promise.all([
    recordLegalAcceptance({
      userId: params.userId ?? null,
      email,
      docSlug: BETA_AGREEMENT.slug,
      docVersion: BETA_AGREEMENT.version,
      source: "beta_sign",
      ip,
      userAgent,
      metadata: meta,
    }),
    recordLegalAcceptance({
      userId: params.userId ?? null,
      email,
      docSlug: TERMS_OF_SERVICE.slug,
      docVersion: TERMS_OF_SERVICE.version,
      source: "beta_sign",
      ip,
      userAgent,
      metadata: meta,
    }),
    recordLegalAcceptance({
      userId: params.userId ?? null,
      email,
      docSlug: PRIVACY_POLICY.slug,
      docVersion: PRIVACY_POLICY.version,
      source: "beta_sign",
      ip,
      userAgent,
      metadata: meta,
    }),
  ]);

  return { ok: true, snapshot: await getAgreementSnapshotForEmail(email) };
}

async function stampAcceptedAgreement(params: {
  email: string;
  userId?: string | null;
  request: Request;
}): Promise<{ ok: true } | { ok: false; reason: string; detail?: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };
  const requestRow = await getBetaCodeRequestByEmail(params.email);
  if (!requestRow) return { ok: false, reason: "not_found" };

  const now = new Date().toISOString();
  const ip = clientIpFromRequest(params.request);
  const userAgent = clientUserAgentFromRequest(params.request);

  if (!requestRow.agreement_signed_at) {
    const { error } = await admin
      .from("beta_code_requests")
      .update({
        agreement_signed_at: now,
        agreement_version: BETA_AGREEMENT.version,
        agreement_signed_ip: ip,
        agreement_signed_user_agent: userAgent?.slice(0, 512) || null,
      })
      .eq("id", requestRow.id);
    if (error) return { ok: false, reason: "db_error", detail: error.message };
  }

  const meta = { request_id: requestRow.id, source: "beta_hub" };
  await Promise.all([
    recordLegalAcceptance({
      userId: params.userId ?? null,
      email: params.email,
      docSlug: BETA_AGREEMENT.slug,
      docVersion: BETA_AGREEMENT.version,
      source: "beta_sign",
      ip,
      userAgent,
      metadata: meta,
    }),
    recordLegalAcceptance({
      userId: params.userId ?? null,
      email: params.email,
      docSlug: TERMS_OF_SERVICE.slug,
      docVersion: TERMS_OF_SERVICE.version,
      source: "beta_sign",
      ip,
      userAgent,
      metadata: meta,
    }),
    recordLegalAcceptance({
      userId: params.userId ?? null,
      email: params.email,
      docSlug: PRIVACY_POLICY.slug,
      docVersion: PRIVACY_POLICY.version,
      source: "beta_sign",
      ip,
      userAgent,
      metadata: meta,
    }),
  ]);
  return { ok: true };
}
