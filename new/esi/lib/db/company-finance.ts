import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  getSeedPrepPlan,
  SEED_PREP_EXPENSES,
  SEED_PREP_MILESTONES,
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
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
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
};

export type FinanceSummary = {
  total_spent_cents: number;
  paid_cents: number;
  due_cents: number;
  planned_cents: number;
  monthly_burn_cents: number;
  by_category: { category: ExpenseCategory; amount_cents: number; count: number }[];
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
};

export type FinanceDashboard = {
  expenses: CompanyExpense[];
  milestones: FundraisingMilestone[];
  summary: FinanceSummary;
  seed_prep: SeedPrepPlan;
};

const CATEGORY_SET = new Set<string>(EXPENSE_CATEGORIES);
const CYCLE_SET = new Set<string>(EXPENSE_BILLING_CYCLES);
const EXPENSE_STATUS_SET = new Set<string>(EXPENSE_STATUSES);
const ROUND_SET = new Set<string>(FUNDRAISING_ROUND_TYPES);
const MILESTONE_STATUS_SET = new Set<string>(FUNDRAISING_STATUSES);

function isMissingTable(message: string): boolean {
  return /esi_company_expenses|esi_fundraising_milestones|relation|does not exist/i.test(message);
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
    created_by: row.created_by ? String(row.created_by) : null,
    updated_by: row.updated_by ? String(row.updated_by) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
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
  };
}

export function summarizeFinance(
  expenses: CompanyExpense[],
  milestones: FundraisingMilestone[]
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

  const activeMilestones = milestones.filter((m) => m.status === "active" || m.status === "planned");
  const seed = milestones.find((m) => m.round_type === "seed") ?? null;
  const seedAsk = seed?.target_amount_cents ?? getSeedPrepPlan().seed_ask_cents;
  const seedRaised = seed?.raised_amount_cents ?? 0;
  const remainingRaise = milestones
    .filter((m) => m.status === "active" || m.status === "planned")
    .reduce((sum, m) => sum + Math.max(0, m.target_amount_cents - m.raised_amount_cents), 0);
  const runway =
    monthlyBurn > 0 ? Math.round((remainingRaise / monthlyBurn) * 10) / 10 : null;

  return {
    total_spent_cents: paid + due,
    paid_cents: paid,
    due_cents: due,
    planned_cents: planned,
    monthly_burn_cents: monthlyBurn,
    by_category,
    expense_count: expenses.filter((e) => e.status !== "canceled").length,
    fundraising_target_cents: milestones.reduce((sum, m) => sum + m.target_amount_cents, 0),
    fundraising_raised_cents: milestones.reduce((sum, m) => sum + m.raised_amount_cents, 0),
    active_milestones: activeMilestones.length,
    hit_milestones: milestones.filter((m) => m.status === "hit" || m.status === "closed").length,
    runway_months_estimate: runway,
    seed_ask_cents: seedAsk,
    seed_raised_cents: seedRaised,
    gap_to_seed_cents: Math.max(0, seedAsk - seedRaised),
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
    const existing = expenses.find(
      (e) => e.vendor.toLowerCase() === template.vendor.toLowerCase()
    );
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
          payment_method: existing.payment_method,
          invoice_url: existing.invoice_url,
          notes: template.notes ?? existing.notes,
        },
        userId
      );
      expensesUpdated += 1;
    }
  }

  for (const template of STARTER_MILESTONE_TEMPLATES) {
    const existing = milestones.find(
      (m) => m.title.toLowerCase() === template.title.toLowerCase()
    );
    if (!existing) {
      // Migrate old "Pre-seed" row title into Seed round when refreshing.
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

export async function fetchFinanceDashboard(): Promise<FinanceDashboard> {
  const [expenses, milestones] = await Promise.all([
    fetchCompanyExpenses(),
    fetchFundraisingMilestones(),
  ]);
  return {
    expenses,
    milestones,
    summary: summarizeFinance(expenses, milestones),
    seed_prep: getSeedPrepPlan(),
  };
}
