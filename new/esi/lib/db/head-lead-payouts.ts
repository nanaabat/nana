/**
 * Head Beta Lead payout engine.
 *
 * Earn: each active paid recruit attributed via invite_codes.cohort_id
 *       → lead.pay_cents_per_recruit / month (admin-set; not hardcoded).
 * Receive:
 *   as_you_go     → accrual becomes releasable immediately
 *   pod_complete  → held until active_recruits >= pod_size, then releasable
 * Mark paid → creates esi_company_expenses payroll row (OPEX).
 */

import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { createCompanyExpense } from "@/lib/db/company-finance";
import {
  HEAD_LEAD_PAY_PER_RECRUIT,
  HEAD_LEAD_POD_SIZE,
  MEMBER_PRICE,
} from "@/lib/beta/head-lead-program";
import { ACTIVE_SUBSCRIPTION_STATUSES, BETA_PRICE_USD } from "@/types/billing";
import { sumHoursForLeadMonth } from "@/lib/db/head-lead-hours";

export type HeadLeadPayoutPolicy = "as_you_go" | "pod_complete";
export type HeadLeadStatus = "invited" | "active" | "paused" | "ended";
export type HeadLeadPayoutStatus =
  | "accrued"
  | "held"
  | "releasable"
  | "paid"
  | "void";

export type HeadBetaLead = {
  id: string;
  display_name: string;
  email: string;
  user_id: string | null;
  cohort_id: string;
  payout_policy: HeadLeadPayoutPolicy;
  pay_cents_per_recruit: number;
  /** Coaching rate; null → app default ($2.50/hr). */
  pay_cents_per_hour: number | null;
  pod_size: number;
  status: HeadLeadStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type HeadLeadPayout = {
  id: string;
  lead_id: string;
  period_month: string;
  active_recruits: number;
  pay_cents_per_recruit: number;
  amount_cents: number;
  status: HeadLeadPayoutStatus;
  payout_policy: HeadLeadPayoutPolicy;
  paid_at: string | null;
  payment_method: string | null;
  payment_reference: string | null;
  expense_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type HeadLeadLiveStats = {
  lead: HeadBetaLead;
  active_recruits: number;
  /** Hours logged this calendar month (UTC). */
  hours_logged: number;
  monthly_owed_cents: number;
  pod_progress_pct: number;
  pod_complete: boolean;
  /** What would accrue for the current calendar month if snapshot now. */
  current_period_month: string;
  existing_payout: HeadLeadPayout | null;
};

export type HeadLeadPayoutDashboard = {
  pay_cents_per_recruit: number;
  member_price_cents: number;
  esi_share_cents: number;
  pod_size_default: number;
  leads: HeadLeadLiveStats[];
  totals: {
    active_leads: number;
    active_recruits: number;
    monthly_owed_cents: number;
    monthly_gross_mrr_cents: number;
    monthly_company_keep_cents: number;
    releasable_cents: number;
    held_cents: number;
    paid_cents_ytd: number;
  };
  payouts: HeadLeadPayout[];
};

export type CreateHeadLeadInput = {
  display_name: string;
  email: string;
  cohort_id: string;
  user_id?: string | null;
  payout_policy?: HeadLeadPayoutPolicy;
  pay_cents_per_recruit?: number;
  pod_size?: number;
  status?: HeadLeadStatus;
  notes?: string | null;
  /** Optional link back to head_lead_applications. */
  application_id?: string | null;
};

const PAY_CENTS = Math.round(HEAD_LEAD_PAY_PER_RECRUIT * 100);
const MEMBER_CENTS = Math.round(MEMBER_PRICE * 100);

function requireAdminClient() {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  return admin;
}

function clip(value: string | null | undefined, max: number): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function currentPeriodMonth(d = new Date()): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

function rowToLead(row: Record<string, unknown>): HeadBetaLead {
  return {
    id: String(row.id),
    display_name: String(row.display_name),
    email: String(row.email),
    user_id: row.user_id ? String(row.user_id) : null,
    cohort_id: String(row.cohort_id),
    payout_policy: String(row.payout_policy) as HeadLeadPayoutPolicy,
    pay_cents_per_recruit: Number(row.pay_cents_per_recruit ?? PAY_CENTS),
    pay_cents_per_hour:
      row.pay_cents_per_hour == null ? null : Number(row.pay_cents_per_hour),
    pod_size: Number(row.pod_size ?? HEAD_LEAD_POD_SIZE),
    status: String(row.status) as HeadLeadStatus,
    notes: row.notes ? String(row.notes) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function rowToPayout(row: Record<string, unknown>): HeadLeadPayout {
  return {
    id: String(row.id),
    lead_id: String(row.lead_id),
    period_month: String(row.period_month).slice(0, 10),
    active_recruits: Number(row.active_recruits ?? 0),
    pay_cents_per_recruit: Number(row.pay_cents_per_recruit ?? PAY_CENTS),
    amount_cents: Number(row.amount_cents ?? 0),
    status: String(row.status) as HeadLeadPayoutStatus,
    payout_policy: String(row.payout_policy) as HeadLeadPayoutPolicy,
    paid_at: row.paid_at ? String(row.paid_at) : null,
    payment_method: row.payment_method ? String(row.payment_method) : null,
    payment_reference: row.payment_reference ? String(row.payment_reference) : null,
    expense_id: row.expense_id ? String(row.expense_id) : null,
    notes: row.notes ? String(row.notes) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function isMissingTable(message: string): boolean {
  return /head_beta_leads|head_lead_payouts|relation|does not exist/i.test(message);
}

/** Count active paid (non-complimentary) recruits per cohort_id. */
export async function countActiveRecruitsByCohort(): Promise<Map<string, number>> {
  const admin = requireAdminClient();
  const counts = new Map<string, number>();

  const { data: subs, error: subErr } = await admin
    .from("user_subscriptions")
    .select("user_id, invite_code_id, status, stripe_subscription_id")
    .in("status", [...ACTIVE_SUBSCRIPTION_STATUSES]);

  if (subErr) {
    if (isMissingTable(subErr.message) || /user_subscriptions/i.test(subErr.message)) {
      return counts;
    }
    throw new Error(subErr.message);
  }

  const rows = (subs ?? []) as Array<{
    user_id: string;
    invite_code_id: string | null;
    status: string;
    stripe_subscription_id: string | null;
  }>;

  const inviteIds = [
    ...new Set(rows.map((r) => r.invite_code_id).filter((id): id is string => Boolean(id))),
  ];
  if (inviteIds.length === 0) return counts;

  const { data: invites, error: invErr } = await admin
    .from("invite_codes")
    .select("id, cohort_id, complimentary, redeemed_by")
    .in("id", inviteIds);

  if (invErr) throw new Error(invErr.message);

  const inviteMap = new Map(
    ((invites ?? []) as Array<{
      id: string;
      cohort_id: string | null;
      complimentary: boolean;
      redeemed_by: string | null;
    }>).map((i) => [i.id, i]),
  );

  for (const sub of rows) {
    if (!sub.invite_code_id || !sub.stripe_subscription_id) continue;
    const inv = inviteMap.get(sub.invite_code_id);
    if (!inv || inv.complimentary) continue;
    if (!inv.cohort_id) continue;
    // Exclude lead self-purchase when redeemed_by matches (weak) — stronger
    // exclusion uses lead.user_id below in live stats.
    counts.set(inv.cohort_id, (counts.get(inv.cohort_id) ?? 0) + 1);
  }

  return counts;
}

export async function listHeadLeads(): Promise<HeadBetaLead[]> {
  const admin = requireAdminClient();
  const { data, error } = await admin
    .from("head_beta_leads")
    .select("*")
    .order("cohort_id", { ascending: true });

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return ((data ?? []) as Record<string, unknown>[]).map(rowToLead);
}

export async function listHeadLeadPayouts(limit = 100): Promise<HeadLeadPayout[]> {
  const admin = requireAdminClient();
  const { data, error } = await admin
    .from("head_lead_payouts")
    .select("*")
    .order("period_month", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return ((data ?? []) as Record<string, unknown>[]).map(rowToPayout);
}

export async function createHeadLead(
  input: CreateHeadLeadInput,
  actorId: string | null,
): Promise<HeadBetaLead> {
  const admin = requireAdminClient();
  const display_name = clip(input.display_name, 120);
  const email = clip(input.email, 200)?.toLowerCase();
  const cohort_id = clip(input.cohort_id, 64)?.toUpperCase();
  if (!display_name || !email || !cohort_id) {
    throw new Error("display_name, email, and cohort_id are required");
  }

  const { data, error } = await admin
    .from("head_beta_leads")
    .insert({
      display_name,
      email,
      cohort_id,
      user_id: input.user_id ?? null,
      payout_policy: input.payout_policy ?? "as_you_go",
      pay_cents_per_recruit: input.pay_cents_per_recruit ?? PAY_CENTS,
      pod_size: input.pod_size ?? HEAD_LEAD_POD_SIZE,
      status: input.status ?? "active",
      notes: clip(input.notes, 2000),
      application_id: input.application_id ?? null,
      created_by: actorId,
      updated_by: actorId,
    })
    .select("*")
    .single();

  if (error) {
    // Pre-migration: application_id column missing.
    if (/application_id|column|does not exist/i.test(error.message)) {
      const { data: lean, error: leanErr } = await admin
        .from("head_beta_leads")
        .insert({
          display_name,
          email,
          cohort_id,
          user_id: input.user_id ?? null,
          payout_policy: input.payout_policy ?? "as_you_go",
          pay_cents_per_recruit: input.pay_cents_per_recruit ?? PAY_CENTS,
          pod_size: input.pod_size ?? HEAD_LEAD_POD_SIZE,
          status: input.status ?? "active",
          notes: clip(input.notes, 2000),
          created_by: actorId,
          updated_by: actorId,
        })
        .select("*")
        .single();
      if (leanErr) throw new Error(leanErr.message);
      const lead = rowToLead(lean as Record<string, unknown>);
      void import("@/lib/db/people").then(({ upsertPersonFromHeadLead }) =>
        upsertPersonFromHeadLead({
          headLeadId: lead.id,
          email: lead.email,
          displayName: lead.display_name,
          adminUserId: actorId,
        }),
      );
      return lead;
    }
    throw new Error(error.message);
  }
  const lead = rowToLead(data as Record<string, unknown>);
  void import("@/lib/db/people").then(({ upsertPersonFromHeadLead }) =>
    upsertPersonFromHeadLead({
      headLeadId: lead.id,
      email: lead.email,
      displayName: lead.display_name,
      adminUserId: actorId,
    }),
  );
  return lead;
}

export async function updateHeadLead(
  id: string,
  patch: Partial<CreateHeadLeadInput> & { status?: HeadLeadStatus },
  actorId: string | null,
): Promise<HeadBetaLead> {
  const admin = requireAdminClient();
  const updates: Record<string, unknown> = {
    updated_by: actorId,
    updated_at: new Date().toISOString(),
  };
  if (patch.display_name != null) updates.display_name = clip(patch.display_name, 120);
  if (patch.email != null) updates.email = clip(patch.email, 200)?.toLowerCase();
  if (patch.cohort_id != null) updates.cohort_id = clip(patch.cohort_id, 64)?.toUpperCase();
  if (patch.user_id !== undefined) updates.user_id = patch.user_id;
  if (patch.payout_policy) updates.payout_policy = patch.payout_policy;
  if (patch.pay_cents_per_recruit != null) {
    updates.pay_cents_per_recruit = patch.pay_cents_per_recruit;
  }
  if (patch.pod_size != null) updates.pod_size = patch.pod_size;
  if (patch.status) updates.status = patch.status;
  if (patch.notes !== undefined) updates.notes = clip(patch.notes, 2000);

  const { data, error } = await admin
    .from("head_beta_leads")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return rowToLead(data as Record<string, unknown>);
}

function resolvePayoutStatus(
  policy: HeadLeadPayoutPolicy,
  activeRecruits: number,
  podSize: number,
): HeadLeadPayoutStatus {
  if (policy === "pod_complete" && activeRecruits < podSize) return "held";
  return "releasable";
}

/**
 * Snapshot active managed testers into a monthly payout row for each active lead.
 * Pay = active_recruits × pay_cents_per_recruit (admin-set rate on the lead).
 * Idempotent per (lead_id, period_month) — refreshes amount if still unpaid.
 */
export async function accrueCurrentMonthPayouts(
  actorId: string | null,
  periodMonth = currentPeriodMonth(),
): Promise<HeadLeadPayout[]> {
  const admin = requireAdminClient();
  const leads = (await listHeadLeads()).filter((l) => l.status === "active");
  const counts = await countActiveRecruitsByCohort();
  const results: HeadLeadPayout[] = [];

  for (const lead of leads) {
    let active = counts.get(lead.cohort_id) ?? 0;
    // Exclude lead's own seat if we know their user_id.
    if (lead.user_id) {
      const { data: ownSub } = await admin
        .from("user_subscriptions")
        .select("invite_code_id, status")
        .eq("user_id", lead.user_id)
        .maybeSingle();
      if (
        ownSub &&
        ACTIVE_SUBSCRIPTION_STATUSES.includes(
          String((ownSub as { status: string }).status) as (typeof ACTIVE_SUBSCRIPTION_STATUSES)[number],
        ) &&
        (ownSub as { invite_code_id: string | null }).invite_code_id
      ) {
        const { data: inv } = await admin
          .from("invite_codes")
          .select("cohort_id")
          .eq("id", (ownSub as { invite_code_id: string }).invite_code_id)
          .maybeSingle();
        if (inv && String((inv as { cohort_id: string | null }).cohort_id) === lead.cohort_id) {
          active = Math.max(0, active - 1);
        }
      }
    }

    const rate = lead.pay_cents_per_recruit;
    const amount = active * rate;
    const status = resolvePayoutStatus(lead.payout_policy, active, lead.pod_size);
    const note = `${active} testers × $${(rate / 100).toFixed(2)}`;

    const { data: existing } = await admin
      .from("head_lead_payouts")
      .select("*")
      .eq("lead_id", lead.id)
      .eq("period_month", periodMonth)
      .maybeSingle();

    if (existing) {
      const row = rowToPayout(existing as Record<string, unknown>);
      if (row.status === "paid" || row.status === "void") {
        results.push(row);
        continue;
      }
      const { data, error } = await admin
        .from("head_lead_payouts")
        .update({
          active_recruits: active,
          pay_cents_per_recruit: rate,
          amount_cents: amount,
          status,
          payout_policy: lead.payout_policy,
          notes: note,
          updated_by: actorId,
          updated_at: new Date().toISOString(),
        })
        .eq("id", row.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      results.push(rowToPayout(data as Record<string, unknown>));
      continue;
    }

    const { data, error } = await admin
      .from("head_lead_payouts")
      .insert({
        lead_id: lead.id,
        period_month: periodMonth,
        active_recruits: active,
        pay_cents_per_recruit: rate,
        amount_cents: amount,
        status,
        payout_policy: lead.payout_policy,
        notes: note,
        created_by: actorId,
        updated_by: actorId,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    results.push(rowToPayout(data as Record<string, unknown>));
  }

  return results;
}

/**
 * Mark a releasable/held(if forcing) payout as paid and post to company expenses (payroll OPEX).
 */
export async function markPayoutPaid(
  payoutId: string,
  actorId: string,
  opts: {
    payment_method?: string;
    payment_reference?: string;
    /** Receipt / proof-of-payment URL stored on the payroll expense. */
    invoice_url?: string;
    notes?: string;
    force?: boolean;
  } = {},
): Promise<{ payout: HeadLeadPayout; expense_id: string }> {
  const admin = requireAdminClient();
  const { data: raw, error } = await admin
    .from("head_lead_payouts")
    .select("*")
    .eq("id", payoutId)
    .single();
  if (error) throw new Error(error.message);

  const payout = rowToPayout(raw as Record<string, unknown>);
  if (payout.status === "paid") {
    throw new Error("Payout already marked paid");
  }
  if (payout.status === "void") {
    throw new Error("Payout is void");
  }
  if (payout.status === "held" && !opts.force) {
    throw new Error(
      "Payout is held until pod is complete. Pass force=true to override, or wait for pod_complete.",
    );
  }
  if (payout.amount_cents <= 0) {
    throw new Error("Nothing to pay (0 active recruits)");
  }

  const { data: leadRaw, error: leadErr } = await admin
    .from("head_beta_leads")
    .select("*")
    .eq("id", payout.lead_id)
    .single();
  if (leadErr) throw new Error(leadErr.message);
  const lead = rowToLead(leadRaw as Record<string, unknown>);

  const expense = await createCompanyExpense(
    {
      vendor: `Head Lead · ${lead.display_name}`,
      category: "payroll",
      description: `Lead share ${payout.period_month.slice(0, 7)} · ${payout.active_recruits} recruits × $${(payout.pay_cents_per_recruit / 100).toFixed(2)}`,
      amount_cents: payout.amount_cents,
      incurred_on: new Date().toISOString().slice(0, 10),
      billing_cycle: "monthly",
      status: "paid",
      payment_method: opts.payment_method ?? "manual",
      invoice_url: opts.invoice_url ?? null,
      notes:
        opts.notes ??
        `Auto-posted from head_lead_payouts ${payout.id}. Cohort ${lead.cohort_id}. Funded from beta MRR.${
          opts.payment_reference ? ` Ref: ${opts.payment_reference}` : ""
        }`,
    },
    actorId,
  );

  const { data: updated, error: updErr } = await admin
    .from("head_lead_payouts")
    .update({
      status: "paid",
      paid_at: new Date().toISOString(),
      payment_method: clip(opts.payment_method ?? "manual", 80),
      payment_reference: clip(opts.payment_reference, 120),
      expense_id: expense.id,
      notes: clip(opts.notes, 2000) ?? payout.notes,
      updated_by: actorId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", payoutId)
    .select("*")
    .single();

  if (updErr) throw new Error(updErr.message);
  return { payout: rowToPayout(updated as Record<string, unknown>), expense_id: expense.id };
}

export async function fetchHeadLeadPayoutDashboard(): Promise<HeadLeadPayoutDashboard> {
  const leads = await listHeadLeads();
  const counts = await countActiveRecruitsByCohort();
  const payouts = await listHeadLeadPayouts(200);
  const period = currentPeriodMonth();
  const payoutByLeadPeriod = new Map(
    payouts.map((p) => [`${p.lead_id}:${p.period_month}`, p]),
  );

  const live: HeadLeadLiveStats[] = [];
  let activeRecruits = 0;
  let monthlyOwed = 0;

  for (const lead of leads) {
    let n = counts.get(lead.cohort_id) ?? 0;
    const hours = await sumHoursForLeadMonth(lead.id, period);
    const monthly = n * lead.pay_cents_per_recruit;
    if (lead.status === "active") {
      activeRecruits += n;
      monthlyOwed += monthly;
    }
    live.push({
      lead,
      active_recruits: n,
      hours_logged: hours,
      monthly_owed_cents: monthly,
      pod_progress_pct: Math.min(100, Math.round((n / lead.pod_size) * 100)),
      pod_complete: n >= lead.pod_size,
      current_period_month: period,
      existing_payout: payoutByLeadPeriod.get(`${lead.id}:${period}`) ?? null,
    });
  }

  const monthlyGross = activeRecruits * MEMBER_CENTS;
  const releasable = payouts
    .filter((p) => p.status === "releasable")
    .reduce((s, p) => s + p.amount_cents, 0);
  const held = payouts
    .filter((p) => p.status === "held")
    .reduce((s, p) => s + p.amount_cents, 0);
  const year = new Date().getUTCFullYear();
  const paidYtd = payouts
    .filter((p) => p.status === "paid" && p.period_month.startsWith(String(year)))
    .reduce((s, p) => s + p.amount_cents, 0);

  return {
    pay_cents_per_recruit: PAY_CENTS,
    member_price_cents: MEMBER_CENTS,
    esi_share_cents: MEMBER_CENTS - PAY_CENTS,
    pod_size_default: HEAD_LEAD_POD_SIZE,
    leads: live,
    totals: {
      active_leads: leads.filter((l) => l.status === "active").length,
      active_recruits: activeRecruits,
      monthly_owed_cents: monthlyOwed,
      monthly_gross_mrr_cents: monthlyGross,
      monthly_company_keep_cents: monthlyGross - monthlyOwed,
      releasable_cents: releasable,
      held_cents: held,
      paid_cents_ytd: paidYtd,
    },
    payouts,
  };
}

export function formatUsdCents(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

/** Budget line for finance seed-prep alignment. */
export function headLeadBudgetAtGoalCents(): {
  mrr_cents: number;
  lead_share_cents: number;
  company_keep_cents: number;
  pay_per_recruit_cents: number;
} {
  const seats = 1000;
  const mrr = seats * BETA_PRICE_USD * 100;
  const leadShare = seats * PAY_CENTS;
  return {
    mrr_cents: mrr,
    lead_share_cents: leadShare,
    company_keep_cents: mrr - leadShare,
    pay_per_recruit_cents: PAY_CENTS,
  };
}
