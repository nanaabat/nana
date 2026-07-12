import { jsonError, jsonOk } from "@/lib/api/http-error";
import { env } from "@/config/env";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import {
  acceptHeadLeadApplication,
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

export async function POST(request: Request, context: RouteContext) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  const { id } = await context.params;
  if (!id) {
    return jsonError(request, 400, { code: "missing_id", message: "Application id required" });
  }

  let body: {
    action?:
      | "mark_reviewing"
      | "accept"
      | "decline"
      | "resend_onboarding"
      | "resend_agreement"
      | "resend_codes";
    note?: string;
    payout_policy?: "as_you_go" | "pod_complete";
    send_codes?: boolean;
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

  if (action === "resend_agreement" || action === "resend_codes") {
    if (application.status !== "accepted" || !application.head_beta_lead_id) {
      return jsonError(request, 409, {
        code: "not_accepted",
        message: "Accept the application before resending agreement or codes",
      });
    }
    // Resolve cohort from linked lead.
    const sb = createSupabaseServiceRoleClient();
    if (!sb) {
      return jsonError(request, 503, { code: "not_configured", message: "Database not configured" });
    }
    const { data: lead } = await sb
      .from("head_beta_leads")
      .select("id, display_name, email, cohort_id, payout_policy")
      .eq("id", application.head_beta_lead_id)
      .maybeSingle();
    if (!lead) {
      return jsonError(request, 404, { code: "lead_missing", message: "Linked Head Lead roster row missing" });
    }

    if (!isResendConfigured()) {
      return jsonError(request, 503, {
        code: "email_not_configured",
        message: "Email is not configured",
      });
    }

    if (action === "resend_agreement") {
      const codes = await listInviteCodesForCohort(String(lead.cohort_id));
      const emailResult = await sendHeadLeadAgreementEmail({
        to: String(lead.email),
        name: String(lead.display_name),
        cohortId: String(lead.cohort_id),
        payoutPolicy: String(lead.payout_policy),
        codesSeeded: codes.length || application.invite_codes_seeded,
      });
      if (!emailResult.ok) {
        return jsonError(request, 502, {
          code: "email_send_failed",
          message: "Could not resend agreement",
          details: emailResult,
        });
      }
      await markHeadLeadAgreementSent({ applicationId: id });
      return jsonOk(request, {
        ok: true,
        agreement_sent: true,
        email_id: emailResult.id,
        cohort_id: lead.cohort_id,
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
    });

    if (!accepted.ok) {
      if (accepted.reason === "already_processed") {
        return jsonError(request, 409, {
          code: "already_processed",
          message: "Application already accepted or declined. Use Resend agreement / codes if needed.",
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

    const sendCodes = body.send_codes !== false;
    let agreement_email_id: string | null = null;
    let agreement_email_error: string | null = null;
    let codes_email_id: string | null = null;
    let codes_email_error: string | null = null;

    if (!isResendConfigured()) {
      agreement_email_error = "email_not_configured";
      codes_email_error = "email_not_configured";
    } else {
      const agreementResult = await sendHeadLeadAgreementEmail({
        to: accepted.lead.email,
        name: accepted.lead.display_name,
        cohortId: accepted.cohortId,
        payoutPolicy: accepted.lead.payout_policy,
        codesSeeded: accepted.codesSeeded,
      });
      if (agreementResult.ok) {
        agreement_email_id = agreementResult.id;
        await markHeadLeadAgreementSent({ applicationId: id });
      } else {
        agreement_email_error = agreementResult.detail ?? agreementResult.reason;
      }

      if (sendCodes) {
        const codesResult = await sendHeadLeadCodesEmail({
          to: accepted.lead.email,
          name: accepted.lead.display_name,
          cohortId: accepted.cohortId,
          codes: accepted.codes,
        });
        if (codesResult.ok) {
          codes_email_id = codesResult.id;
        } else {
          codes_email_error = codesResult.detail ?? codesResult.reason;
        }
      }
    }

    // Accept succeeded even if email failed — admin uses resend_* (parity with beta invite).
    if (agreement_email_error && !agreement_email_id) {
      return jsonError(request, 502, {
        code: "email_send_failed",
        message: `Lead ${accepted.cohortId} provisioned (${accepted.codesSeeded} codes) but agreement email failed. Use Resend agreement — do not Accept again.`,
        details: {
          cohort_id: accepted.cohortId,
          lead_id: accepted.lead.id,
          codes_seeded: accepted.codesSeeded,
          agreement_email_error,
          codes_email_error,
        },
      });
    }

    return jsonOk(request, {
      ok: true,
      application: accepted.application,
      lead: accepted.lead,
      cohort_id: accepted.cohortId,
      codes_seeded: accepted.codesSeeded,
      agreement_sent: Boolean(agreement_email_id),
      agreement_email_id,
      codes_sent: Boolean(codes_email_id),
      codes_email_id,
      codes_email_error,
      portal_url: `${(env.NEXT_PUBLIC_APP_URL || "https://tryesi.com").replace(/\/$/, "")}/lead`,
    });
  }

  return jsonError(request, 400, {
    code: "unknown_action",
    message: `Unknown action: ${action}`,
  });
}
