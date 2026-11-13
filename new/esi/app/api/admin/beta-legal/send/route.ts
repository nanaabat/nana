import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { HEAD_LEAD_PAY_PER_RECRUIT } from "@/lib/beta/head-lead-program";
import { ensureBetaAgreementSignReady } from "@/lib/db/beta-code-requests";
import { ensureHeadLeadAgreementSignReady } from "@/lib/db/head-lead-applications";
import { isResendConfigured } from "@/lib/email/resend";
import {
  betaAgreementSignUrl,
  sendBetaAgreementEmail,
} from "@/lib/email/send-beta-agreement-email";
import { sendHeadLeadAgreementEmail } from "@/lib/email/send-head-lead-agreement-email";
import { env } from "@/config/env";
import { resolveMarketingAppOrigin } from "@/lib/config/public-hosts";
import type { BetaLegalDocId } from "@/lib/legal/beta-program-agreements";

function headLeadSignUrl(token: string): string {
  const base = resolveMarketingAppOrigin(env.NEXT_PUBLIC_APP_URL);
  return `${base}/legal/head-lead-sign?token=${encodeURIComponent(token)}`;
}

export async function POST(request: Request) {
  const gate = await requireAdminCapability(request, "beta_program");
  if (!gate.ok) return gate.response;

  if (!isResendConfigured()) {
    return jsonError(request, 503, {
      code: "email_not_configured",
      message: "Set ESI_RESEND_API_KEY and ESI_EMAIL_FROM in Vercel env",
    });
  }

  let body: {
    doc?: BetaLegalDocId;
    to?: string;
    name?: string;
    cohort_id?: string;
    invite_code?: string;
    payout_policy?: string;
    pay_dollars?: number;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const doc = body.doc;
  const to = body.to?.trim().toLowerCase();
  if (!to || !to.includes("@")) {
    return jsonError(request, 400, { code: "validation_error", message: "Valid to email required" });
  }
  if (doc !== "beta_agreement" && doc !== "head_lead_agreement") {
    return jsonError(request, 400, {
      code: "validation_error",
      message: 'doc must be "beta_agreement" or "head_lead_agreement"',
    });
  }

  if (doc === "beta_agreement") {
    const ready = await ensureBetaAgreementSignReady({
      email: to,
      name: body.name,
    });
    if (!ready.ok) {
      if (ready.reason === "already_accepted") {
        return jsonError(request, 409, {
          code: "already_accepted",
          message:
            "This email already has an accepted beta invite. Use Resend invite from Applications instead.",
        });
      }
      return jsonError(request, 502, {
        code: ready.reason,
        message: ready.detail ?? "Could not prepare beta sign link",
      });
    }

    const signUrl = betaAgreementSignUrl(ready.signToken);
    const result = await sendBetaAgreementEmail({
      to,
      name: body.name || ready.request.name,
      signUrl,
    });
    if (!result.ok) {
      return jsonError(request, 502, {
        code: "email_send_failed",
        message: "Could not send beta agreement email",
        details: result.detail,
      });
    }
    return jsonOk(request, {
      ok: true,
      doc,
      email_id: result.id,
      sign_url: signUrl,
      request_id: ready.request.id,
    });
  }

  const name = body.name?.trim();
  if (!name) {
    return jsonError(request, 400, {
      code: "validation_error",
      message: "name required for Head Lead contract",
    });
  }

  const payDollars =
    typeof body.pay_dollars === "number" && body.pay_dollars > 0
      ? body.pay_dollars
      : HEAD_LEAD_PAY_PER_RECRUIT;
  const payCents = Math.round(payDollars * 100);

  const ready = await ensureHeadLeadAgreementSignReady({
    email: to,
    name,
    agreedPayCentsPerRecruit: payCents,
  });
  if (!ready.ok) {
    return jsonError(request, 502, {
      code: ready.reason,
      message: ready.detail ?? "Could not prepare Head Lead sign link",
    });
  }

  const signUrl = headLeadSignUrl(ready.signToken);
  const result = await sendHeadLeadAgreementEmail({
    to,
    name,
    cohortId: body.cohort_id,
    payoutPolicy: body.payout_policy,
    signUrl,
    payCentsPerRecruit: payCents,
  });
  if (!result.ok) {
    return jsonError(request, 502, {
      code: "email_send_failed",
      message: "Could not send Head Lead agreement email",
      details: result.detail,
    });
  }
  return jsonOk(request, {
    ok: true,
    doc,
    email_id: result.id,
    sign_url: signUrl,
    application_id: ready.application.id,
    pay_cents_per_recruit: payCents,
  });
}
