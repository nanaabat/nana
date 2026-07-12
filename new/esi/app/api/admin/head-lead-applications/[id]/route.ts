import { jsonError, jsonOk } from "@/lib/api/http-error";
import { env } from "@/config/env";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import {
  acceptHeadLeadApplication,
  ensureHeadLeadAgreementSignReady,
  getHeadLeadApplicationById,
  listInviteCodesForCohort,
  markHeadLeadAgreementSent,
  markHeadLeadApplicationDeclined,
  markHeadLeadApplicationReviewing,
} from "@/lib/db/head-lead-applications";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { isResendConfigured } from "@/lib/email/resend";
import { sendHeadLeadAgreementEmail } from "@/lib/email/send-head-lead-agreement-email";
import { sendHeadLeadApplicationReceivedEmail } from "@/lib/email/send-head-lead-application-received";
import { sendHeadLeadCodesEmail } from "@/lib/email/send-head-lead-codes-email";
import { sendHeadLeadDeclineEmail } from "@/lib/email/send-head-lead-decline-email";
import { revokeUnusedCohortCodes } from "@/lib/db/lead-invites";

type RouteContext = { params: Promise<{ id: string }> };

function formatSlot(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York",
  });
}

function resolvePayCents(body: {
  pay_dollars_per_tester?: number;
  pay_cents_per_recruit?: number;
}): number | null {
  if (
    typeof body.pay_cents_per_recruit === "number" &&
    Number.isFinite(body.pay_cents_per_recruit) &&
    body.pay_cents_per_recruit > 0
  ) {
    return Math.round(body.pay_cents_per_recruit);
  }
  if (
    typeof body.pay_dollars_per_tester === "number" &&
    Number.isFinite(body.pay_dollars_per_tester) &&
    body.pay_dollars_per_tester > 0
  ) {
    return Math.round(body.pay_dollars_per_tester * 100);
  }
  return null;
}

export async function POST(request: Request, context: RouteContext) {
  const gate = await requireAdminCapability(request, "beta_program");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const { id } = await context.params;
  if (!id) {
    return jsonError(request, 400, { code: "missing_id", message: "Application id required" });
  }

  let body: {
    action?:
      | "mark_reviewing"
      | "send_agreement"
      | "accept"
      | "decline"
      | "resend_onboarding"
      | "resend_agreement"
      | "resend_codes"
      | "revoke_unused_codes";
    note?: string;
    payout_policy?: "as_you_go" | "pod_complete";
    send_codes?: boolean;
    /** Dollars per managed tester / month (e.g. 5 → $50 for 10 testers). */
    pay_dollars_per_tester?: number;
    pay_cents_per_recruit?: number;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const action = body.action;
  if (!action) {
    return jsonError(request, 400, { code: "missing_action", message: "action required" });
  }

  const application = await getHeadLeadApplicationById(id);
  if (!application) {
    return jsonError(request, 404, { code: "not_found", message: "Head Lead application not found" });
  }

  if (action === "mark_reviewing") {
    const result = await markHeadLeadApplicationReviewing({
      applicationId: id,
      adminUserId: admin.id,
      note: body.note,
    });
    if (!result.ok) {
      if (result.reason === "not_pending") {
        return jsonError(request, 409, {
          code: "already_processed",
          message: "Only pending applications can move to reviewing",
        });
      }
      return jsonError(request, 502, {
        code: result.reason,
        message: result.detail ?? "Could not update status",
      });
    }
    return jsonOk(request, { ok: true, application: result.application });
  }

  if (action === "send_agreement" || action === "resend_agreement") {
    if (application.status === "declined") {
      return jsonError(request, 409, {
        code: "already_processed",
        message: "Application already declined",
      });
    }
    if (application.status === "accepted") {
      // After provision: resend welcome/contract reminder (handled below).
      if (action === "send_agreement") {
        return jsonError(request, 409, {
          code: "already_processed",
          message: "Already provisioned — use Resend agreement if needed",
        });
      }
    } else if (application.status === "signed") {
      return jsonError(request, 409, {
        code: "already_signed",
        message: "Already signed — use Accept · provision",
      });
    } else {
      // pending | reviewing | agreement_sent — email contract with sign link
      if (!isResendConfigured()) {
        return jsonError(request, 503, {
          code: "email_not_configured",
          message: "Email is not configured",
        });
      }
      const payCents =
        resolvePayCents(body) ??
        (application.agreed_pay_cents_per_recruit &&
        application.agreed_pay_cents_per_recruit > 0
          ? application.agreed_pay_cents_per_recruit
          : null);
      if (!payCents) {
        return jsonError(request, 400, {
          code: "missing_pay_rate",
          message:
            "Enter pay dollars per managed tester / month (e.g. 5.00 → $50 if they manage 10).",
        });
      }
      const marked = await markHeadLeadAgreementSent({
        applicationId: id,
        agreedPayCentsPerRecruit: payCents,
      });
      if (!marked?.agreement_sign_token) {
        return jsonError(request, 502, {
          code: "token_failed",
          message:
            "Could not prepare sign token — apply migrations head_lead_sign_and_hours + head_lead_agreed_pay",
        });
      }
      const signUrl = `${(env.NEXT_PUBLIC_APP_URL || "https://tryesi.com").replace(/\/$/, "")}/legal/head-lead-sign?token=${encodeURIComponent(marked.agreement_sign_token)}`;
      const emailResult = await sendHeadLeadAgreementEmail({
        to: application.email,
        name: application.name,
        signUrl,
        payCentsPerRecruit: payCents,
      });
      if (!emailResult.ok) {
        return jsonError(request, 502, {
          code: "email_send_failed",
          message: "Could not send payment agreement email",
          details: emailResult,
        });
      }
      return jsonOk(request, {
        ok: true,
        application: marked,
        agreement_sent: true,
        email_id: emailResult.id,
        sign_url: signUrl,
        pay_cents_per_recruit: payCents,
      });
    }
  }

  if (action === "decline") {
    if (!isResendConfigured()) {
      return jsonError(request, 503, {
        code: "email_not_configured",
        message: "Configure Resend before declining (sends thank-you email)",
      });
    }
    const emailResult = await sendHeadLeadDeclineEmail({
      to: application.email,
      name: application.name,
      note: body.note,
    });
    if (!emailResult.ok) {
      return jsonError(request, 502, {
        code: "email_send_failed",
        message: "Could not send decline email",
        details: emailResult,
      });
    }
    const sentAt = new Date().toISOString();
    const result = await markHeadLeadApplicationDeclined({
      applicationId: id,
      adminUserId: admin.id,
      note: body.note,
      declineEmailSentAt: sentAt,
    });
    if (!result.ok) {
      return jsonError(request, 409, {
        code: result.reason,
        message:
          result.reason === "already_processed"
            ? "Application already processed (decline email may have sent)"
            : "Could not decline application",
      });
    }
    return jsonOk(request, {
      ok: true,
      application: result.application,
      email_id: emailResult.id,
    });
  }

  if (action === "resend_onboarding") {
    if (!isResendConfigured()) {
      return jsonError(request, 503, {
        code: "email_not_configured",
        message: "Email is not configured",
      });
    }
    const emailResult = await sendHeadLeadApplicationReceivedEmail({
      name: application.name,
      email: application.email,
      screeningLabel: formatSlot(application.screening_starts_at) ?? undefined,
    });
    if (!emailResult.ok) {
      return jsonError(request, 502, {
        code: "email_send_failed",
        message: "Could not resend thank-you email",
        details: emailResult,
      });
    }
    return jsonOk(request, {
      ok: true,
      to: application.email,
      received_email_sent: true,
      email_id: emailResult.id,
    });
  }

  if (action === "resend_agreement" || action === "resend_codes" || action === "revoke_unused_codes") {
    if (application.status !== "accepted" || !application.head_beta_lead_id) {
      return jsonError(request, 409, {
        code: "not_accepted",
        message: "Accept the application before resending or revoking codes",
      });
    }
    // Resolve cohort from linked lead.
    const sb = createSupabaseServiceRoleClient();
    if (!sb) {
      return jsonError(request, 503, { code: "not_configured", message: "Database not configured" });
    }
    const { data: lead } = await sb
      .from("head_beta_leads")
      .select("id, display_name, email, cohort_id, payout_policy, pay_cents_per_recruit")
      .eq("id", application.head_beta_lead_id)
      .maybeSingle();
    if (!lead) {
      return jsonError(request, 404, { code: "lead_missing", message: "Linked Head Lead roster row missing" });
    }

    if (action === "revoke_unused_codes") {
      const revoked = await revokeUnusedCohortCodes(String(lead.cohort_id));
      if (!revoked.ok) {
        return jsonError(request, 502, {
          code: revoked.reason,
          message: revoked.detail ?? "Could not revoke unused codes",
        });
      }
      return jsonOk(request, {
        ok: true,
        cohort_id: lead.cohort_id,
        revoked: revoked.revoked,
      });
    }

    if (!isResendConfigured()) {
      return jsonError(request, 503, {
        code: "email_not_configured",
        message: "Email is not configured",
      });
    }

    if (action === "resend_agreement") {
      const codes = await listInviteCodesForCohort(String(lead.cohort_id));
      const payCents = Number(
        (lead as { pay_cents_per_recruit?: number }).pay_cents_per_recruit ?? 0,
      );
      const rate = payCents > 0 ? payCents : null;
      if (!rate) {
        return jsonError(request, 400, {
          code: "missing_pay_rate",
          message: "Lead has no pay rate — set pay on the roster before resending.",
        });
      }
      const ready = await ensureHeadLeadAgreementSignReady({
        email: String(lead.email),
        name: String(lead.display_name),
        agreedPayCentsPerRecruit: rate,
      });
      if (!ready.ok) {
        return jsonError(request, 502, {
          code: ready.reason,
          message: ready.detail ?? "Could not prepare sign link",
        });
      }
      const signUrl = `${(env.NEXT_PUBLIC_APP_URL || "https://tryesi.com").replace(/\/$/, "")}/legal/head-lead-sign?token=${encodeURIComponent(ready.signToken)}`;
      const emailResult = await sendHeadLeadAgreementEmail({
        to: String(lead.email),
        name: String(lead.display_name),
        cohortId: String(lead.cohort_id),
        payoutPolicy: String(lead.payout_policy),
        codesSeeded: codes.length || application.invite_codes_seeded,
        payCentsPerRecruit: rate,
        signUrl,
      });
      if (!emailResult.ok) {
        return jsonError(request, 502, {
          code: "email_send_failed",
          message: "Could not resend agreement",
          details: emailResult,
        });
      }
      return jsonOk(request, {
        ok: true,
        agreement_sent: true,
        email_id: emailResult.id,
        cohort_id: lead.cohort_id,
        sign_url: signUrl,
      });
    }

    const codes = await listInviteCodesForCohort(String(lead.cohort_id));
    if (!codes.length) {
      return jsonError(request, 404, {
        code: "no_codes",
        message: "No invite codes found for this lead cohort",
      });
    }
    const codesResult = await sendHeadLeadCodesEmail({
      to: String(lead.email),
      name: String(lead.display_name),
      cohortId: String(lead.cohort_id),
      codes,
    });
    if (!codesResult.ok) {
      return jsonError(request, 502, {
        code: "email_send_failed",
        message: "Could not resend codes email",
        details: codesResult,
      });
    }
    return jsonOk(request, {
      ok: true,
      codes_sent: true,
      codes_count: codes.length,
      cohort_id: lead.cohort_id,
      email_id: codesResult.id,
    });
  }

  if (action === "accept") {
    const accepted = await acceptHeadLeadApplication({
      applicationId: id,
      adminUserId: admin.id,
      payoutPolicy: body.payout_policy,
      note: body.note,
      payCentsPerRecruit: resolvePayCents(body) ?? undefined,
    });

    if (!accepted.ok) {
      if (accepted.reason === "already_processed") {
        return jsonError(request, 409, {
          code: "already_processed",
          message: "Application already accepted or declined. Use Resend agreement / codes if needed.",
        });
      }
      if (accepted.reason === "not_signed") {
        return jsonError(request, 409, {
          code: "not_signed",
          message:
            accepted.detail ??
            "Send payment agreement first and wait until they sign, then Accept / provision.",
        });
      }
      if (accepted.reason === "no_seats") {
        return jsonError(request, 503, {
          code: "no_seats",
          message: "All 10 Head Lead seats (HBL-01…HBL-10) are filled",
        });
      }
      if (accepted.reason === "seed_failed") {
        return jsonError(request, 502, {
          code: "seed_failed",
          message: accepted.detail ?? "Could not seed invite codes; roster rolled back — try Accept again",
        });
      }
      return jsonError(request, 502, {
        code: accepted.reason,
        message: accepted.detail ?? "Could not accept application",
      });
    }

    // Already signed — refresh sign link so they can re-open the private contract.
    let agreement_email_id: string | null = null;
    let agreement_email_error: string | null = null;

    if (isResendConfigured()) {
      const ready = await ensureHeadLeadAgreementSignReady({
        email: accepted.lead.email,
        name: accepted.lead.display_name,
        agreedPayCentsPerRecruit: accepted.lead.pay_cents_per_recruit,
      });
      if (!ready.ok) {
        agreement_email_error = ready.detail ?? ready.reason;
      } else {
        const signUrl = `${(env.NEXT_PUBLIC_APP_URL || "https://tryesi.com").replace(/\/$/, "")}/legal/head-lead-sign?token=${encodeURIComponent(ready.signToken)}`;
        const agreementResult = await sendHeadLeadAgreementEmail({
          to: accepted.lead.email,
          name: accepted.lead.display_name,
          cohortId: accepted.cohortId,
          payoutPolicy: accepted.lead.payout_policy,
          codesSeeded: accepted.codesSeeded,
          payCentsPerRecruit: accepted.lead.pay_cents_per_recruit,
          signUrl,
        });
        if (agreementResult.ok) {
          agreement_email_id = agreementResult.id;
        } else {
          agreement_email_error = agreementResult.detail ?? agreementResult.reason;
        }
      }
    } else {
      agreement_email_error = "email_not_configured";
    }

    return jsonOk(request, {
      ok: true,
      application: accepted.application,
      lead: accepted.lead,
      cohort_id: accepted.cohortId,
      codes_seeded: accepted.codesSeeded,
      personal_code: accepted.personalCode,
      personal_code_emailed: Boolean(accepted.personalCode),
      agreement_sent: Boolean(agreement_email_id),
      agreement_email_id,
      agreement_email_error,
      portal_url: `${(env.NEXT_PUBLIC_APP_URL || "https://tryesi.com").replace(/\/$/, "")}/lead`,
    });
  }

  return jsonError(request, 400, {
    code: "unknown_action",
    message: `Unknown action: ${action}`,
  });
}
