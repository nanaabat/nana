import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessMiniapp } from "@/lib/db/program-miniapp-access";
import {
  fetchHeadLeadPayoutDashboard,
  listHeadLeads,
  type HeadLeadLiveStats,
  type HeadBetaLead,
} from "@/lib/db/head-lead-payouts";
import { headLeadSchedule } from "@/lib/beta/head-lead-program";

function emptyStats(lead: HeadBetaLead): HeadLeadLiveStats {
  const period = `${new Date().toISOString().slice(0, 7)}-01`;
  return {
    lead,
    active_recruits: 0,
    hours_logged: 0,
    monthly_owed_cents: 0,
    pod_progress_pct: 0,
    pod_complete: false,
    current_period_month: period,
    existing_payout: null,
  };
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user?.email) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in required" });
  }

  const access = await canAccessMiniapp("lead-portal", user.email);
  if (!access.allowed) {
    return jsonError(request, 403, {
      code: "forbidden",
      message: "Head Lead portal is restricted to contracted leads (or allowlisted emails).",
      details: { reason: access.reason },
    });
  }

  try {
    const leads = await listHeadLeads();
    const lead =
      leads.find((l) => l.email.toLowerCase() === user.email!.toLowerCase()) ?? null;

    const dash = await fetchHeadLeadPayoutDashboard();
    const statsFromDash = lead
      ? dash.leads.find((row) => row.lead.id === lead.id) ?? null
      : null;

    if (!lead) {
      const placeholder: HeadBetaLead = {
        id: "allowlist",
        display_name: user.email.split("@")[0] ?? "Guest",
        email: user.email,
        user_id: user.id,
        cohort_id: "—",
        payout_policy: "as_you_go",
        pay_cents_per_recruit: 250,
        pay_cents_per_hour: 250,
        pod_size: 100,
        status: "invited",
        notes: "Allowlisted without Head Lead roster row",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      return jsonOk(request, {
        lead: {
          id: placeholder.id,
          display_name: placeholder.display_name,
          email: placeholder.email,
          cohort_id: placeholder.cohort_id,
          payout_policy: placeholder.payout_policy,
          pod_size: placeholder.pod_size,
          status: placeholder.status,
        },
        stats: emptyStats(placeholder),
        training: headLeadSchedule.phase1.days,
        access_reason: access.reason,
      });
    }

    return jsonOk(request, {
      lead: {
        id: lead.id,
        display_name: lead.display_name,
        email: lead.email,
        cohort_id: lead.cohort_id,
        payout_policy: lead.payout_policy,
        pod_size: lead.pod_size,
        status: lead.status,
        pay_cents_per_recruit: lead.pay_cents_per_recruit,
      },
      stats: statsFromDash ?? emptyStats(lead),
      training: headLeadSchedule.phase1.days,
      access_reason: access.reason,
    });
  } catch (e) {
    return jsonError(request, 500, {
      code: "lead_portal_failed",
      message: e instanceof Error ? e.message : "Could not load portal",
    });
  }
}
