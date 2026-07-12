import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  getAmbitionRaisePlan,
  type AmbitionRaisePlan,
} from "@/lib/finance/ambition-raise";
import {
  getSeedPrepPlan,
  SAFE_INSTRUMENTS,
  SAFE_STATUSES,
  SEED_PREP_EXPENSES,
  SEED_PREP_MILESTONES,
  type SafeInstrument,
  type SafeStatus,
  type SeedPrepPlan,
} from "@/lib/finance/seed-prep";

export const EXPENSE_CATEGORIES = [
  "domain",
  "hosting",
  "database",
  "ai",
  "payments",
  "email",
  "tools",
  "marketing",
  "legal",
  "payroll",
  "other",
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_BILLING_CYCLES = ["one_time", "monthly", "yearly", "usage"] as const;
export type ExpenseBillingCycle = (typeof EXPENSE_BILLING_CYCLES)[number];

export const EXPENSE_STATUSES = ["planned", "paid", "due", "canceled"] as const;
export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];

export const FUNDRAISING_ROUND_TYPES = [
  "bootstrap",
  "friends_family",
  "pre_seed",
  "seed",
  "series_a",
  "grant",
  "revenue",
  "other",
] as const;
export type FundraisingRoundType = (typeof FUNDRAISING_ROUND_TYPES)[number];

export const FUNDRAISING_STATUSES = ["planned", "active", "hit", "missed", "closed"] as const;
export type FundraisingStatus = (typeof FUNDRAISING_STATUSES)[number];

export const REVENUE_SOURCES = ["stripe", "manual", "other"] as const;
export type RevenueSource = (typeof REVENUE_SOURCES)[number];

export const REVENUE_CATEGORIES = ["beta_subscription", "enterprise", "other"] as const;
export type RevenueCategory = (typeof REVENUE_CATEGORIES)[number];

export type CompanyExpense = {
  id: string;
  vendor: string;
  category: ExpenseCategory;
  description: string;
  amount_cents: number;
  currency: string;
  incurred_on: string;
  billing_cycle: ExpenseBillingCycle;
  status: ExpenseStatus;
  payment_method: string | null;
  invoice_url: string | null;
  notes: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type FundraisingMilestone = {
  id: string;
  title: string;
  round_type: FundraisingRoundType;
  target_amount_cents: number;
  raised_amount_cents: number;
  currency: string;
  status: FundraisingStatus;
  target_date: string | null;
  closed_date: string | null;
  sort_order: number;
  criteria: string | null;
  notes: string | null;
  valuation_cents: number | null;
  equity_pct: number | null;
  instrument: SafeInstrument | null;
  safe_status: SafeStatus | null;
  safe_doc_url: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type CompanyRevenue = {
  id: string;
  source: RevenueSource;
  category: RevenueCategory;
  description: string;
  amount_cents: number;
  net_cents: number | null;
  currency: string;
  received_on: string;
  stripe_invoice_id: string | null;
  stripe_subscription_id: string | null;
  stripe_customer_id: string | null;
  user_id: string | null;
  invite_code_id: string | null;
  cohort_id: string | null;
  invoice_url: string | null;
  notes: string | null;
  created_at: string;
};

export type ExpenseInput = {
  vendor: string;
  category: ExpenseCategory;
  description?: string;
  amount_cents: number;
  currency?: string;
  incurred_on: string;
  billing_cycle?: ExpenseBillingCycle;
  status?: ExpenseStatus;
  payment_method?: string | null;
  invoice_url?: string | null;
  notes?: string | null;
};

export type FundraisingMilestoneInput = {
  title: string;
  round_type?: FundraisingRoundType;
  target_amount_cents: number;
  raised_amount_cents?: number;
  currency?: string;
  status?: FundraisingStatus;
  target_date?: string | null;
  closed_date?: string | null;
  sort_order?: number;
  criteria?: string | null;
  notes?: string | null;
  valuation_cents?: number | null;
  equity_pct?: number | null;
  instrument?: SafeInstrument | null;
  safe_status?: SafeStatus | null;
  safe_doc_url?: string | null;
};

export type CompanyRevenueInput = {
  source?: RevenueSource;
  category?: RevenueCategory;
  description?: string;
  amount_cents: number;
  net_cents?: number | null;
  currency?: string;
  received_on: string;
  stripe_invoice_id?: string | null;
  stripe_subscription_id?: string | null;
  stripe_customer_id?: string | null;
  user_id?: string | null;
  invite_code_id?: string | null;
  cohort_id?: string | null;
  invoice_url?: string | null;
  notes?: string | null;
};

export type DueVendorSummary = {
  vendor: string;
  category: ExpenseCategory;
  amount_cents: number;
  billing_cycle: ExpenseBillingCycle;
  notes: string | null;
};

export type FinanceSummary = {
  total_spent_cents: number;
  paid_cents: number;
  due_cents: number;
  planned_cents: number;
  monthly_burn_cents: number;
  by_category: { category: ExpenseCategory; amount_cents: number; count: number }[];
  /** Top due vendors for Admin OS strip (Resend, Actions, etc.). */
  due_vendors: DueVendorSummary[];
  expense_count: number;
  fundraising_target_cents: number;
  fundraising_raised_cents: number;
  active_milestones: number;
  hit_milestones: number;
  /** Months of runway at current burn vs remaining raise targets (active/planned). */
  runway_months_estimate: number | null;
  seed_ask_cents: number;
  seed_raised_cents: number;
  gap_to_seed_cents: number;
  seed_valuation_cents: number | null;
  seed_equity_pct: number | null;
  seed_instrument: string | null;
  seed_safe_status: string | null;
  revenue_total_cents: number;
  revenue_net_cents: number;
  revenue_count: number;
  revenue_mrr_cents: number;
};

export type FinanceDashboard = {
  expenses: CompanyExpense[];
  milestones: FundraisingMilestone[];
  revenue: CompanyRevenue[];
  summary: FinanceSummary;
  seed_prep: SeedPrepPlan;
  ambition_raise: AmbitionRaisePlan;
};

const CATEGORY_SET = new Set<string>(EXPENSE_CATEGORIES);
const CYCLE_SET = new Set<string>(EXPENSE_BILLING_CYCLES);
const EXPENSE_STATUS_SET = new Set<string>(EXPENSE_STATUSES);
const ROUND_SET = new Set<string>(FUNDRAISING_ROUND_TYPES);
const MILESTONE_STATUS_SET = new Set<string>(FUNDRAISING_STATUSES);
const INSTRUMENT_SET = new Set<string>(SAFE_INSTRUMENTS);
const SAFE_STATUS_SET = new Set<string>(SAFE_STATUSES);
const REVENUE_SOURCE_SET = new Set<string>(REVENUE_SOURCES);
const REVENUE_CATEGORY_SET = new Set<string>(REVENUE_CATEGORIES);

function isMissingTable(message: string): boolean {
  return /esi_company_expenses|esi_fundraising_milestones|esi_company_revenue|relation|does not exist/i.test(
    message
  );
}

function requireAdminClient() {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  return admin;
}

function optionalAdminClient() {
  return createSupabaseServiceRoleClient();
}

function clip(value: string | null | undefined, max: number): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function requireDate(value: string, label: string): string {
  const v = value.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error(`${label} must be YYYY-MM-DD`);
  return v;
}

function optionalDate(value: string | null | undefined, label: string): string | null {
  if (value == null || !String(value).trim()) return null;
  return requireDate(String(value), label);
}

function optionalNonNegInt(value: number | null | undefined, label: string): number | null {
  if (value == null) return null;
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n < 0) throw new Error(`${label} must be >= 0`);
  return n;
}

function optionalEquityPct(value: number | null | undefined): number | null {
  if (value == null) return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 100) throw new Error("equity_pct must be 0–100");
  return Math.round(n * 1000) / 1000;
}

function rowToExpense(row: Record<string, unknown>): CompanyExpense {
  return {
    id: String(row.id),
    vendor: String(row.vendor),
    category: String(row.category) as ExpenseCategory,
    description: String(row.description ?? ""),
    amount_cents: Number(row.amount_cents ?? 0),
    currency: String(row.currency ?? "USD"),
    incurred_on: String(row.incurred_on).slice(0, 10),
    billing_cycle: String(row.billing_cycle) as ExpenseBillingCycle,
    status: String(row.status) as ExpenseStatus,
    payment_method: row.payment_method ? String(row.payment_method) : null,
    invoice_url: row.invoice_url ? String(row.invoice_url) : null,
    notes: row.notes ? String(row.notes) : null,
    created_by: row.created_by ? String(row.created_by) : null,
    updated_by: row.updated_by ? String(row.updated_by) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function rowToMilestone(row: Record<string, unknown>): FundraisingMilestone {
  return {
    id: String(row.id),
    title: String(row.title),
    round_type: String(row.round_type) as FundraisingRoundType,
    target_amount_cents: Number(row.target_amount_cents ?? 0),
    raised_amount_cents: Number(row.raised_amount_cents ?? 0),
    currency: String(row.currency ?? "USD"),
    status: String(row.status) as FundraisingStatus,
    target_date: row.target_date ? String(row.target_date).slice(0, 10) : null,
    closed_date: row.closed_date ? String(row.closed_date).slice(0, 10) : null,
    sort_order: Number(row.sort_order ?? 0),
    criteria: row.criteria ? String(row.criteria) : null,
    notes: row.notes ? String(row.notes) : null,
    valuation_cents:
      row.valuation_cents == null || row.valuation_cents === ""
        ? null
        : Number(row.valuation_cents),
    equity_pct:
      row.equity_pct == null || row.equity_pct === "" ? null : Number(row.equity_pct),
    instrument: row.instrument ? (String(row.instrument) as SafeInstrument) : null,
    safe_status: row.safe_status ? (String(row.safe_status) as SafeStatus) : null,
    safe_doc_url: row.safe_doc_url ? String(row.safe_doc_url) : null,
    created_by: row.created_by ? String(row.created_by) : null,
    updated_by: row.updated_by ? String(row.updated_by) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function rowToRevenue(row: Record<string, unknown>): CompanyRevenue {
  return {
    id: String(row.id),
    source: String(row.source ?? "stripe") as RevenueSource,
    category: String(row.category ?? "beta_subscription") as RevenueCategory,
    description: String(row.description ?? ""),
    amount_cents: Number(row.amount_cents ?? 0),
    net_cents: row.net_cents == null ? null : Number(row.net_cents),
    currency: String(row.currency ?? "USD"),
    received_on: String(row.received_on).slice(0, 10),
    stripe_invoice_id: row.stripe_invoice_id ? String(row.stripe_invoice_id) : null,
    stripe_subscription_id: row.stripe_subscription_id
      ? String(row.stripe_subscription_id)
      : null,
    stripe_customer_id: row.stripe_customer_id ? String(row.stripe_customer_id) : null,
    user_id: row.user_id ? String(row.user_id) : null,
    invite_code_id: row.invite_code_id ? String(row.invite_code_id) : null,
    cohort_id: row.cohort_id ? String(row.cohort_id) : null,
    invoice_url: row.invoice_url ? String(row.invoice_url) : null,
    notes: row.notes ? String(row.notes) : null,
    created_at: String(row.created_at),
  };
}

function normalizeExpenseInput(input: ExpenseInput) {
  const vendor = clip(input.vendor, 120);
  if (!vendor) throw new Error("Vendor is required");
  if (!CATEGORY_SET.has(input.category)) throw new Error("Invalid expense category");
  const amount = Math.round(Number(input.amount_cents));
  if (!Number.isFinite(amount) || amount < 0) throw new Error("Amount must be >= 0");
  const billing = input.billing_cycle ?? "one_time";
  if (!CYCLE_SET.has(billing)) throw new Error("Invalid billing cycle");
  const status = input.status ?? "paid";
  if (!EXPENSE_STATUS_SET.has(status)) throw new Error("Invalid expense status");
  return {
    vendor,
    category: input.category,
    description: clip(input.description ?? "", 500) ?? "",
    amount_cents: amount,
    currency: (clip(input.currency ?? "USD", 3) ?? "USD").toUpperCase(),
    incurred_on: requireDate(input.incurred_on, "incurred_on"),
    billing_cycle: billing,
    status,
    payment_method: clip(input.payment_method, 80),
    invoice_url: clip(input.invoice_url, 500),
    notes: clip(input.notes, 2000),
  };
}

function normalizeMilestoneInput(input: FundraisingMilestoneInput) {
  const title = clip(input.title, 160);
  if (!title) throw new Error("Title is required");
  const round = input.round_type ?? "pre_seed";
  if (!ROUND_SET.has(round)) throw new Error("Invalid round type");
  const target = Math.round(Number(input.target_amount_cents));
  if (!Number.isFinite(target) || target < 0) throw new Error("Target amount must be >= 0");
  const raised = Math.round(Number(input.raised_amount_cents ?? 0));
  if (!Number.isFinite(raised) || raised < 0) throw new Error("Raised amount must be >= 0");
  const status = input.status ?? "planned";
  if (!MILESTONE_STATUS_SET.has(status)) throw new Error("Invalid milestone status");
  const instrument = input.instrument ?? null;
  if (instrument && !INSTRUMENT_SET.has(instrument)) throw new Error("Invalid instrument");
  const safeStatus = input.safe_status ?? null;
  if (safeStatus && !SAFE_STATUS_SET.has(safeStatus)) throw new Error("Invalid SAFE status");
  return {
    title,
    round_type: round,
    target_amount_cents: target,
    raised_amount_cents: raised,
    currency: (clip(input.currency ?? "USD", 3) ?? "USD").toUpperCase(),
    status,
    target_date: optionalDate(input.target_date, "target_date"),
    closed_date: optionalDate(input.closed_date, "closed_date"),
    sort_order: Math.round(Number(input.sort_order ?? 0)) || 0,
    criteria: clip(input.criteria, 4000),
    notes: clip(input.notes, 2000),
    valuation_cents: optionalNonNegInt(input.valuation_cents, "valuation_cents"),
    equity_pct: optionalEquityPct(input.equity_pct),
    instrument,
    safe_status: safeStatus,
    safe_doc_url: clip(input.safe_doc_url, 500),
  };
}

function normalizeRevenueInput(input: CompanyRevenueInput) {
  const source = input.source ?? "stripe";
  if (!REVENUE_SOURCE_SET.has(source)) throw new Error("Invalid revenue source");
  const category = input.category ?? "beta_subscription";
  if (!REVENUE_CATEGORY_SET.has(category)) throw new Error("Invalid revenue category");
  const amount = Math.round(Number(input.amount_cents));
  if (!Number.isFinite(amount) || amount < 0) throw new Error("Amount must be >= 0");
  const net = input.net_cents == null ? null : Math.round(Number(input.net_cents));
  if (net != null && (!Number.isFinite(net) || net < 0)) {
    throw new Error("net_cents must be >= 0");
  }
  return {
    source,
    category,
    description: clip(input.description ?? "", 500) ?? "",
    amount_cents: amount,
    net_cents: net,
    currency: (clip(input.currency ?? "USD", 3) ?? "USD").toUpperCase(),
    received_on: requireDate(input.received_on, "received_on"),
    stripe_invoice_id: clip(input.stripe_invoice_id, 120),
    stripe_subscription_id: clip(input.stripe_subscription_id, 120),
    stripe_customer_id: clip(input.stripe_customer_id, 120),
    user_id: clip(input.user_id, 80),
    invite_code_id: clip(input.invite_code_id, 80),
    cohort_id: clip(input.cohort_id, 80),
    invoice_url: clip(input.invoice_url, 500),
    notes: clip(input.notes, 2000),
  };
}

export function summarizeFinance(
  expenses: CompanyExpense[],
  milestones: FundraisingMilestone[],
  revenue: CompanyRevenue[] = []
): FinanceSummary {
  const byCategoryMap = new Map<ExpenseCategory, { amount_cents: number; count: number }>();
  let paid = 0;
  let due = 0;
  let planned = 0;
  let monthlyBurn = 0;

  for (const e of expenses) {
    if (e.status === "canceled") continue;
    const bucket = byCategoryMap.get(e.category) ?? { amount_cents: 0, count: 0 };
    bucket.amount_cents += e.amount_cents;
    bucket.count += 1;
    byCategoryMap.set(e.category, bucket);

    if (e.status === "paid") paid += e.amount_cents;
    else if (e.status === "due") due += e.amount_cents;
    else if (e.status === "planned") planned += e.amount_cents;

    if (e.status === "paid" || e.status === "due") {
      if (e.billing_cycle === "monthly") monthlyBurn += e.amount_cents;
      else if (e.billing_cycle === "yearly") monthlyBurn += Math.round(e.amount_cents / 12);
      else if (e.billing_cycle === "usage") monthlyBurn += e.amount_cents;
    }
  }

  const by_category = EXPENSE_CATEGORIES.map((category) => {
    const row = byCategoryMap.get(category);
    return {
      category,
      amount_cents: row?.amount_cents ?? 0,
      count: row?.count ?? 0,
    };
  }).filter((row) => row.count > 0);

  const plan = getSeedPrepPlan();
  const activeMilestones = milestones.filter((m) => m.status === "active" || m.status === "planned");
  const seed = milestones.find((m) => m.round_type === "seed") ?? null;
  const seedAsk = seed?.target_amount_cents ?? plan.seed_ask_cents;
  const seedRaised = seed?.raised_amount_cents ?? 0;
  const remainingRaise = milestones
    .filter((m) => m.status === "active" || m.status === "planned")
    .reduce((sum, m) => sum + Math.max(0, m.target_amount_cents - m.raised_amount_cents), 0);
  const runway =
    monthlyBurn > 0 ? Math.round((remainingRaise / monthlyBurn) * 10) / 10 : null;

  const revenueTotal = revenue.reduce((sum, r) => sum + r.amount_cents, 0);
  const revenueNet = revenue.reduce(
    (sum, r) => sum + (r.net_cents != null ? r.net_cents : r.amount_cents),
    0
  );
  const monthPrefix = new Date().toISOString().slice(0, 7);
  const revenueMrr = revenue
    .filter(
      (r) =>
        r.category === "beta_subscription" && r.received_on.slice(0, 7) === monthPrefix
    )
    .reduce((sum, r) => sum + r.amount_cents, 0);

  const dueByVendor = new Map<string, DueVendorSummary>();
  for (const e of expenses) {
    if (e.status !== "due") continue;
    const key = e.vendor.toLowerCase();
    const prev = dueByVendor.get(key);
    if (!prev) {
      dueByVendor.set(key, {
        vendor: e.vendor,
        category: e.category,
        amount_cents: e.amount_cents,
        billing_cycle: e.billing_cycle,
        notes: e.notes,
      });
      continue;
    }
    dueByVendor.set(key, {
      ...prev,
      amount_cents: prev.amount_cents + e.amount_cents,
      notes: prev.notes ?? e.notes,
    });
  }
  const due_vendors = [...dueByVendor.values()]
    .sort((a, b) => b.amount_cents - a.amount_cents)
    .slice(0, 8);

  return {
    total_spent_cents: paid + due,
    paid_cents: paid,
    due_cents: due,
    planned_cents: planned,
    monthly_burn_cents: monthlyBurn,
    by_category,
    due_vendors,
    expense_count: expenses.filter((e) => e.status !== "canceled").length,
    fundraising_target_cents: milestones.reduce((sum, m) => sum + m.target_amount_cents, 0),
    fundraising_raised_cents: milestones.reduce((sum, m) => sum + m.raised_amount_cents, 0),
    active_milestones: activeMilestones.length,
    hit_milestones: milestones.filter((m) => m.status === "hit" || m.status === "closed").length,
    runway_months_estimate: runway,
    seed_ask_cents: seedAsk,
    seed_raised_cents: seedRaised,
    gap_to_seed_cents: Math.max(0, seedAsk - seedRaised),
    seed_valuation_cents: seed?.valuation_cents ?? plan.seed_post_money_valuation_cents,
    seed_equity_pct: seed?.equity_pct ?? plan.seed_equity_pct,
    seed_instrument: seed?.instrument ?? plan.seed_instrument,
    seed_safe_status: seed?.safe_status ?? plan.yc_safe.status,
    revenue_total_cents: revenueTotal,
    revenue_net_cents: revenueNet,
    revenue_count: revenue.length,
    revenue_mrr_cents: revenueMrr,
  };
}

export async function fetchCompanyExpenses(): Promise<CompanyExpense[]> {
  const admin = optionalAdminClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("esi_company_expenses")
    .select("*")
    .order("incurred_on", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return (data ?? []).map((row) => rowToExpense(row as Record<string, unknown>));
}

export async function createCompanyExpense(
  input: ExpenseInput,
  userId: string
): Promise<CompanyExpense> {
  const admin = requireAdminClient();
  const payload = {
    ...normalizeExpenseInput(input),
    created_by: userId,
    updated_by: userId,
  };
  const { data, error } = await admin
    .from("esi_company_expenses")
    .insert(payload)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return rowToExpense(data as Record<string, unknown>);
}

export async function updateCompanyExpense(
  id: string,
  input: ExpenseInput,
  userId: string
): Promise<CompanyExpense> {
  const admin = requireAdminClient();
  const payload = {
    ...normalizeExpenseInput(input),
    updated_by: userId,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await admin
    .from("esi_company_expenses")
    .update(payload)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return rowToExpense(data as Record<string, unknown>);
}

export async function deleteCompanyExpense(id: string): Promise<void> {
  const admin = requireAdminClient();
  const { error } = await admin.from("esi_company_expenses").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function fetchFundraisingMilestones(): Promise<FundraisingMilestone[]> {
  const admin = optionalAdminClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("esi_fundraising_milestones")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return (data ?? []).map((row) => rowToMilestone(row as Record<string, unknown>));
}

export async function createFundraisingMilestone(
  input: FundraisingMilestoneInput,
  userId: string
): Promise<FundraisingMilestone> {
  const admin = requireAdminClient();
  const payload = {
    ...normalizeMilestoneInput(input),
    created_by: userId,
    updated_by: userId,
  };
  const { data, error } = await admin
    .from("esi_fundraising_milestones")
    .insert(payload)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return rowToMilestone(data as Record<string, unknown>);
}

export async function updateFundraisingMilestone(
  id: string,
  input: FundraisingMilestoneInput,
  userId: string
): Promise<FundraisingMilestone> {
  const admin = requireAdminClient();
  const payload = {
    ...normalizeMilestoneInput(input),
    updated_by: userId,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await admin
    .from("esi_fundraising_milestones")
    .update(payload)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return rowToMilestone(data as Record<string, unknown>);
}

export async function deleteFundraisingMilestone(id: string): Promise<void> {
  const admin = requireAdminClient();
  const { error } = await admin.from("esi_fundraising_milestones").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function fetchCompanyRevenue(): Promise<CompanyRevenue[]> {
  const admin = optionalAdminClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("esi_company_revenue")
    .select("*")
    .order("received_on", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return (data ?? []).map((row) => rowToRevenue(row as Record<string, unknown>));
}

/**
 * Insert revenue row. Idempotent on stripe_invoice_id (unique partial index).
 * Returns existing row when Stripe retries the same invoice.
 */
export async function createCompanyRevenue(
  input: CompanyRevenueInput
): Promise<{ item: CompanyRevenue; created: boolean }> {
  const admin = requireAdminClient();
  const payload = normalizeRevenueInput(input);

  if (payload.stripe_invoice_id) {
    const { data: existing } = await admin
      .from("esi_company_revenue")
      .select("*")
      .eq("stripe_invoice_id", payload.stripe_invoice_id)
      .maybeSingle();
    if (existing) {
      return { item: rowToRevenue(existing as Record<string, unknown>), created: false };
    }
  }

  const { data, error } = await admin
    .from("esi_company_revenue")
    .insert(payload)
    .select("*")
    .single();

  if (error) {
    if (payload.stripe_invoice_id && /duplicate|unique/i.test(error.message)) {
      const { data: existing } = await admin
        .from("esi_company_revenue")
        .select("*")
        .eq("stripe_invoice_id", payload.stripe_invoice_id)
        .maybeSingle();
      if (existing) {
        return { item: rowToRevenue(existing as Record<string, unknown>), created: false };
      }
    }
    throw new Error(error.message);
  }
  return { item: rowToRevenue(data as Record<string, unknown>), created: true };
}

/** Seed-prep defaults: realistic burn + raise ladder (edit amounts after seeding). */
export const STARTER_EXPENSE_TEMPLATES: Omit<ExpenseInput, "incurred_on">[] = SEED_PREP_EXPENSES.map(
  (row) => ({ ...row })
);

export const STARTER_MILESTONE_TEMPLATES: FundraisingMilestoneInput[] = SEED_PREP_MILESTONES.map(
  (row) => ({ ...row })
);

export async function seedStarterFinance(
  userId: string,
  options?: { refreshDefaults?: boolean }
): Promise<{
  expenses_created: number;
  milestones_created: number;
  expenses_updated: number;
  milestones_updated: number;
}> {
  const refresh = Boolean(options?.refreshDefaults);
  const expenses = await fetchCompanyExpenses();
  const milestones = await fetchFundraisingMilestones();
  let expensesCreated = 0;
  let milestonesCreated = 0;
  let expensesUpdated = 0;
  let milestonesUpdated = 0;
  const today = new Date().toISOString().slice(0, 10);

  for (const template of STARTER_EXPENSE_TEMPLATES) {
    const legacyAliases: Record<string, string[]> = {
      godaddy: ["domain registrar", "paypal *godaddy.com"],
      cursor: ["ai / cursor"],
    };
    const aliases = legacyAliases[template.vendor.toLowerCase()] ?? [];
    const existing = expenses.find((e) => {
      const v = e.vendor.toLowerCase();
      return v === template.vendor.toLowerCase() || aliases.includes(v);
    });
    if (!existing) {
      await createCompanyExpense({ ...template, incurred_on: today }, userId);
      expensesCreated += 1;
      continue;
    }
    if (refresh || existing.amount_cents === 0) {
      await updateCompanyExpense(
        existing.id,
        {
          vendor: template.vendor,
          category: template.category,
          description: template.description,
          amount_cents: template.amount_cents,
          incurred_on: existing.incurred_on || today,
          billing_cycle: template.billing_cycle,
          status: template.status,
          payment_method: existing.payment_method ?? "venmo",
          invoice_url: existing.invoice_url,
          notes: template.notes ?? existing.notes,
        },
        userId
      );
      expensesUpdated += 1;
    }
  }

  for (const template of STARTER_MILESTONE_TEMPLATES) {
    const existing =
      milestones.find((m) => m.title.toLowerCase() === template.title.toLowerCase()) ??
      (template.round_type
        ? milestones.find((m) => m.round_type === template.round_type)
        : undefined);
    if (!existing) {
      const legacy =
        template.round_type === "seed"
          ? milestones.find((m) => m.round_type === "pre_seed" || /pre-?seed/i.test(m.title))
          : undefined;
      if (legacy && refresh) {
        await updateFundraisingMilestone(
          legacy.id,
          {
            ...template,
            raised_amount_cents: legacy.raised_amount_cents,
          },
          userId
        );
        milestonesUpdated += 1;
      } else {
        await createFundraisingMilestone(template, userId);
        milestonesCreated += 1;
      }
      continue;
    }
    if (refresh) {
      await updateFundraisingMilestone(
        existing.id,
        {
          ...template,
          raised_amount_cents: existing.raised_amount_cents,
        },
        userId
      );
      milestonesUpdated += 1;
    }
  }

  return {
    expenses_created: expensesCreated,
    milestones_created: milestonesCreated,
    expenses_updated: expensesUpdated,
    milestones_updated: milestonesUpdated,
  };
}

/**
 * Upsert current-month planned OPEX from seed-prep monthly vendors.
 * Skips vendors that already have a row incurred in this calendar month
 * (so real invoices/receipts are not overwritten).
 */
export async function refreshMonthlyExpenses(userId: string): Promise<{
  created: number;
  skipped: number;
}> {
  const expenses = await fetchCompanyExpenses();
  const monthPrefix = new Date().toISOString().slice(0, 7);
  const today = new Date().toISOString().slice(0, 10);
  let created = 0;
  let skipped = 0;

  for (const template of STARTER_EXPENSE_TEMPLATES) {
    if (template.billing_cycle !== "monthly" && template.billing_cycle !== "usage") {
      skipped += 1;
      continue;
    }
    const existingThisMonth = expenses.find(
      (e) =>
        e.vendor.toLowerCase() === template.vendor.toLowerCase() &&
        e.incurred_on.slice(0, 7) === monthPrefix
    );
    if (existingThisMonth) {
      skipped += 1;
      continue;
    }
    await createCompanyExpense(
      {
        ...template,
        incurred_on: today,
        status: template.status === "paid" ? "due" : template.status,
        notes: `${template.notes ?? ""} · Monthly refresh ${monthPrefix}`.trim(),
      },
      userId
    );
    created += 1;
  }

  return { created, skipped };
}

export async function fetchFinanceDashboard(): Promise<FinanceDashboard> {
  const [expenses, milestones, revenue] = await Promise.all([
    fetchCompanyExpenses(),
    fetchFundraisingMilestones(),
    fetchCompanyRevenue(),
  ]);
  return {
    expenses,
    milestones,
    revenue,
    summary: summarizeFinance(expenses, milestones, revenue),
    seed_prep: getSeedPrepPlan(),
    ambition_raise: getAmbitionRaisePlan(),
  };
}
