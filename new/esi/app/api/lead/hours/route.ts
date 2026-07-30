import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessMiniapp } from "@/lib/db/program-miniapp-access";
import { listHeadLeads } from "@/lib/db/head-lead-payouts";
import {
  insertHourLog,
  listHourLogsForLead,
  payCentsPerHour,
  sumHoursForLeadMonth,
} from "@/lib/db/head-lead-hours";

async function resolveLeadForUser(email: string) {
  const leads = await listHeadLeads();
  return leads.find((l) => l.email.toLowerCase() === email.toLowerCase()) ?? null;
}

function currentPeriodMonth(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user?.email) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in required" });
  }
  const access = await canAccessMiniapp("lead-portal", user.email);
  if (!access.allowed) {
    return jsonError(request, 403, { code: "forbidden", message: "Head Lead portal only" });
  }

  const lead = await resolveLeadForUser(user.email);
  if (!lead || lead.cohort_id === "—") {
    return jsonError(request, 404, {
      code: "no_roster",
      message: "No Head Lead roster yet",
    });
  }

  const period = currentPeriodMonth();
  const [logs, hoursThisMonth] = await Promise.all([
    listHourLogsForLead(lead.id),
    sumHoursForLeadMonth(lead.id, period),
  ]);
  const rate = payCentsPerHour(lead.pay_cents_per_hour);

  return jsonOk(request, {
    logs,
    hours_this_month: hoursThisMonth,
    pay_cents_per_hour: rate,
    pay_per_hour: rate / 100,
    earned_cents_this_month: Math.round(hoursThisMonth * rate),
    period_month: period,
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user?.email) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in required" });
  }
  const access = await canAccessMiniapp("lead-portal", user.email);
  if (!access.allowed) {
    return jsonError(request, 403, { code: "forbidden", message: "Head Lead portal only" });
  }

  const lead = await resolveLeadForUser(user.email);
  if (!lead || lead.cohort_id === "—") {
    return jsonError(request, 404, {
      code: "no_roster",
      message: "No Head Lead roster yet",
    });
  }

  let body: { hours?: number; work_date?: string; note?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const result = await insertHourLog({
    leadId: lead.id,
    hours: Number(body.hours),
    workDate: body.work_date,
    note: body.note,
  });

  if (!result.ok) {
    return jsonError(request, result.reason === "invalid_hours" ? 400 : 502, {
      code: result.reason,
      message:
        result.reason === "invalid_hours"
          ? "Hours must be between 0 and 24"
          : result.detail ?? "Could not save hours",
    });
  }

  const period = currentPeriodMonth();
  const hoursThisMonth = await sumHoursForLeadMonth(lead.id, period);
  const rate = payCentsPerHour(lead.pay_cents_per_hour);

  return jsonOk(request, {
    ok: true,
    log: result.log,
    hours_this_month: hoursThisMonth,
    pay_cents_per_hour: rate,
    earned_cents_this_month: Math.round(hoursThisMonth * rate),
    pay_hint: `${hoursThisMonth} h logged this month (pay is per managed tester, not hours)`,
  });
}
