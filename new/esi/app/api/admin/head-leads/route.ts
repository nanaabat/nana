import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import {
  accrueCurrentMonthPayouts,
  createHeadLead,
  fetchHeadLeadPayoutDashboard,
  updateHeadLead,
  type CreateHeadLeadInput,
  type HeadLeadPayoutPolicy,
  type HeadLeadStatus,
} from "@/lib/db/head-lead-payouts";
import { sendHeadLeadAgreementEmail } from "@/lib/email/send-head-lead-agreement-email";
import { isResendConfigured } from "@/lib/email/resend";

export async function GET(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  try {
    const dashboard = await fetchHeadLeadPayoutDashboard();
    return jsonOk(request, dashboard);
  } catch (e) {
    return jsonError(request, 500, {
      code: "head_leads_load_failed",
      message: e instanceof Error ? e.message : "Could not load head leads",
    });
  }
}

export async function POST(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  let body: {
    action?: "create" | "update" | "accrue";
    lead?: CreateHeadLeadInput;
    id?: string;
    patch?: Partial<CreateHeadLeadInput> & { status?: HeadLeadStatus };
    period_month?: string;
    /** When creating a lead, email the Head Lead contract (default true). */
    send_agreement?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  try {
    if (body.action === "accrue") {
      const payouts = await accrueCurrentMonthPayouts(admin.id, body.period_month);
      const dashboard = await fetchHeadLeadPayoutDashboard();
      return jsonOk(request, { payouts, dashboard });
    }

    if (body.action === "update") {
      if (!body.id) {
        return jsonError(request, 400, { code: "validation_error", message: "id required" });
      }
      const item = await updateHeadLead(body.id, body.patch ?? {}, admin.id);
      return jsonOk(request, { item });
    }

    // default: create
    if (!body.lead) {
      return jsonError(request, 400, {
        code: "validation_error",
        message: "lead payload required (or action=accrue|update)",
      });
    }
    if (body.lead.payout_policy) {
      const p = body.lead.payout_policy as HeadLeadPayoutPolicy;
      if (p !== "as_you_go" && p !== "pod_complete") {
        return jsonError(request, 400, {
          code: "validation_error",
          message: "payout_policy must be as_you_go or pod_complete",
        });
      }
    }
    const item = await createHeadLead(body.lead, admin.id);
    const shouldSend = body.send_agreement !== false;
    let agreement_email_id: string | null = null;
    let agreement_email_error: string | null = null;

    if (shouldSend) {
      if (!isResendConfigured()) {
        agreement_email_error = "email_not_configured";
      } else {
        const emailResult = await sendHeadLeadAgreementEmail({
          to: item.email,
          name: item.display_name,
          cohortId: item.cohort_id,
          payoutPolicy: item.payout_policy,
          payCentsPerRecruit: item.pay_cents_per_recruit,
        });
        if (emailResult.ok) {
          agreement_email_id = emailResult.id;
        } else {
          agreement_email_error = emailResult.detail ?? emailResult.reason;
        }
      }
    }

    return jsonOk(
      request,
      {
        item,
        agreement_email_id,
        agreement_email_error,
        agreement_sent: Boolean(agreement_email_id),
      },
      { status: 201 },
    );
  } catch (e) {
    return jsonError(request, 400, {
      code: "head_leads_action_failed",
      message: e instanceof Error ? e.message : "Action failed",
    });
  }
}
