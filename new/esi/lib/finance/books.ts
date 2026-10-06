/**
 * Cash-basis books and investor team sheet.
 * Journals are derived from the ops ledger and People compensation.
 * Due bills stay off the P&L until they are paid. Salary on the team
 * sheet is a commitment until a payroll expense is posted.
 */

export const BOOKS_ACCOUNTS = [
  { code: "1000", name: "Cash", kind: "asset" },
  { code: "2100", name: "Deferred revenue", kind: "liability" },
  { code: "2200", name: "SAFE proceeds", kind: "liability" },
  { code: "4000", name: "Subscription revenue", kind: "income" },
  { code: "4100", name: "Other revenue", kind: "income" },
  { code: "5000", name: "Operating expenses", kind: "expense" },
  { code: "5100", name: "Payroll", kind: "expense" },
  { code: "5200", name: "Legal", kind: "expense" },
  { code: "5300", name: "Payment fees", kind: "expense" },
] as const;

export type BooksAccountCode = (typeof BOOKS_ACCOUNTS)[number]["code"];
export type BooksAccountKind = (typeof BOOKS_ACCOUNTS)[number]["kind"];

const ACCOUNT_BY_CODE = new Map(BOOKS_ACCOUNTS.map((account) => [account.code, account]));

export type BooksExpenseInput = {
  id: string;
  vendor: string;
  category: string;
  description: string;
  amount_cents: number;
  currency?: string;
  incurred_on: string;
  billing_cycle: string;
  status: string;
  invoice_url: string | null;
};

export type BooksRevenueInput = {
  id: string;
  source: string;
  category: string;
  description: string;
  amount_cents: number;
  net_cents: number | null;
  currency?: string;
  received_on: string;
  stripe_invoice_id: string | null;
  stripe_customer_id: string | null;
  invoice_url: string | null;
};

export type BooksMilestoneInput = {
  id: string;
  title: string;
  round_type: string;
  raised_amount_cents: number;
  status: string;
  target_date: string | null;
  closed_date: string | null;
  created_at: string;
};

export type BooksCompensationInput = {
  employment_class: string;
  base_salary_cents: number | null;
  equity_type: string;
  equity_percent: number | null;
  equity_shares: number | null;
  vesting_months: number;
  cliff_months: number;
  vesting_start: string | null;
};

export type BooksPersonInput = {
  id: string;
  display_name: string;
  preferred_name: string | null;
  email: string;
  relationship: string;
  status: string;
  title: string | null;
  start_date: string | null;
  head_lead_id: string | null;
  compensation: BooksCompensationInput | null;
};

export type BooksRaiseInput = {
  ask_cents: number;
  raised_cents: number;
  valuation_cents: number | null;
  equity_pct: number | null;
  instrument: string | null;
  safe_status: string | null;
  raise_runway_months: number | null;
  /** Existing ledger burn (every paid and due row stacked). Labeled apart from run-rate. */
  ledger_burn_cents: number;
  use_of_funds: { label: string; pct: number; amount_cents: number }[];
};

export type JournalLine = {
  date: string;
  account: BooksAccountCode;
  account_name: string;
  debit_cents: number;
  credit_cents: number;
  memo: string;
  source_type: "expense" | "revenue" | "safe";
  source_id: string;
  source_url: string | null;
};

export type BooksCheck = {
  id: string;
  label: string;
  status: "tied" | "open";
  detail: string;
};

export type TeamSheetRow = {
  person_id: string;
  name: string;
  email: string;
  title: string | null;
  relationship: string;
  status: string;
  section: "team" | "contractor" | "former";
  employment_class: string | null;
  annual_cash_cents: number;
  monthly_cash_cents: number;
  equity_label: string;
  equity_percent: number | null;
  equity_shares: number | null;
  vest_label: string;
  start_date: string | null;
  program_share: boolean;
};

export type CompanyBooksPack = {
  basis: string;
  month: string | null;
  period_label: string;
  balanced: boolean;
  debit_cents: number;
  credit_cents: number;
  pnl: { account: BooksAccountCode; name: string; amount_cents: number }[];
  period_revenue_cents: number;
  period_expense_cents: number;
  period_net_cents: number;
  cash_in_cents: number;
  cash_out_cents: number;
  period_cash_cents: number;
  cash_movements: {
    date: string;
    memo: string;
    direction: "in" | "out";
    amount_cents: number;
    source_url: string | null;
  }[];
  position: {
    cash_cents: number;
    safe_proceeds_cents: number;
    deferred_revenue_cents: number;
  };
  run_rate_burn_cents: number;
  books_runway_months: number | null;
  /** Paid bills not covered by customer cash or a received raise. Founder paid these. */
  founder_paid_cents: number;
  cash_source_note: string;
  commitments: {
    id: string;
    vendor: string;
    category: string;
    amount_cents: number;
    incurred_on: string;
    invoice_url: string | null;
  }[];
  journal: JournalLine[];
  team_sheet: {
    rows: TeamSheetRow[];
    team_annual_cash_cents: number;
    founder_annual_cash_cents: number;
    founder_count: number;
  founder_equity_percent: number;
  /** No grants on file: ownership stays with the founder. */
  founder_owns_all: boolean;
  contractor_count: number;
    equity_percent: number;
    equity_shares: number;
    ledger_payroll_annual_cents: number;
    payroll_gap_cents: number;
  } | null;
  team_sheet_note: string | null;
  raise: BooksRaiseInput;
  checks: BooksCheck[];
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const ACTIVE = new Set(["offer_accepted", "onboarding", "active", "leave"]);
const TEAM_RELATIONSHIPS = new Set(["founder", "employee", "intern", "advisor"]);

const BASIS =
  "Cash basis. Paid bills and received cash post when they happen. Due bills stay off the P&L until paid. Monthly subscription cash is recognized when it arrives. Prepaid annual terms are not deferred yet, so deferred revenue stays at zero.";

export function formatBooksCents(cents: number): string {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function periodLabel(month: string | null): string {
  if (!month) return "All activity";
  const [year, raw] = month.split("-");
  const index = Number(raw) - 1;
  const name = MONTHS[index] ?? month;
  return `${name} ${year}`;
}

function account(code: BooksAccountCode) {
  const row = ACCOUNT_BY_CODE.get(code);
  if (!row) throw new Error(`Unknown account ${code}`);
  return row;
}

function expenseAccount(category: string): BooksAccountCode {
  if (category === "payroll") return "5100";
  if (category === "legal") return "5200";
  return "5000";
}

function revenueAccount(category: string): BooksAccountCode {
  if (category === "beta_subscription" || category === "enterprise") return "4000";
  return "4100";
}

function pushLine(
  lines: JournalLine[],
  input: {
    date: string;
    code: BooksAccountCode;
    debit_cents: number;
    credit_cents: number;
    memo: string;
    source_type: JournalLine["source_type"];
    source_id: string;
    source_url: string | null;
  },
) {
  const row = account(input.code);
  lines.push({
    date: input.date,
    account: row.code,
    account_name: row.name,
    debit_cents: input.debit_cents,
    credit_cents: input.credit_cents,
    memo: input.memo,
    source_type: input.source_type,
    source_id: input.source_id,
    source_url: input.source_url,
  });
}

function postBalanced(
  lines: JournalLine[],
  input: {
    date: string;
    memo: string;
    source_type: JournalLine["source_type"];
    source_id: string;
    source_url: string | null;
    legs: { code: BooksAccountCode; debit_cents: number; credit_cents: number }[];
  },
) {
  for (const leg of input.legs) {
    if (leg.debit_cents <= 0 && leg.credit_cents <= 0) continue;
    pushLine(lines, { ...input, ...leg });
  }
}

export function postBooksJournal(input: {
  expenses: BooksExpenseInput[];
  revenue: BooksRevenueInput[];
  milestones: BooksMilestoneInput[];
}): JournalLine[] {
  const lines: JournalLine[] = [];

  for (const expense of input.expenses) {
    if (expense.status !== "paid" || expense.amount_cents <= 0) continue;
    const code = expenseAccount(expense.category);
    const memo = expense.description
      ? `${expense.vendor} · ${expense.description}`
      : expense.vendor;
    postBalanced(lines, {
      date: expense.incurred_on.slice(0, 10),
      memo,
      source_type: "expense",
      source_id: expense.id,
      source_url: expense.invoice_url,
      legs: [
        { code, debit_cents: expense.amount_cents, credit_cents: 0 },
        { code: "1000", debit_cents: 0, credit_cents: expense.amount_cents },
      ],
    });
  }

  for (const row of input.revenue) {
    if (row.amount_cents <= 0) continue;
    const cash = row.net_cents == null ? row.amount_cents : Math.max(0, row.net_cents);
    const fee = Math.max(0, row.amount_cents - cash);
    const credited = cash + fee;
    const memo = row.description
      ? `${row.description}`
      : row.stripe_invoice_id
        ? `Revenue ${row.stripe_invoice_id}`
        : "Revenue";
    postBalanced(lines, {
      date: row.received_on.slice(0, 10),
      memo,
      source_type: "revenue",
      source_id: row.id,
      source_url: row.invoice_url,
      legs: [
        { code: "1000", debit_cents: cash, credit_cents: 0 },
        { code: "5300", debit_cents: fee, credit_cents: 0 },
        { code: revenueAccount(row.category), debit_cents: 0, credit_cents: credited },
      ],
    });
  }

  for (const milestone of input.milestones) {
    const funded = milestone.status === "hit" || milestone.status === "closed";
    if (!funded || milestone.raised_amount_cents <= 0) continue;
    const date = (
      milestone.closed_date ||
      milestone.target_date ||
      milestone.created_at ||
      ""
    ).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    postBalanced(lines, {
      date,
      memo: `${milestone.title} · SAFE proceeds`,
      source_type: "safe",
      source_id: milestone.id,
      source_url: null,
      legs: [
        { code: "1000", debit_cents: milestone.raised_amount_cents, credit_cents: 0 },
        { code: "2200", debit_cents: 0, credit_cents: milestone.raised_amount_cents },
      ],
    });
  }

  lines.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.source_id !== b.source_id) return a.source_id < b.source_id ? -1 : 1;
    return b.debit_cents - a.debit_cents;
  });
  return lines;
}

function inPeriod(date: string, month: string | null): boolean {
  if (!month) return true;
  return date.slice(0, 7) === month;
}

function throughPeriod(date: string, month: string | null): boolean {
  if (!month) return true;
  return date.slice(0, 7) <= month;
}

function signedAmount(kind: BooksAccountKind, debit: number, credit: number): number {
  if (kind === "asset" || kind === "expense") return debit - credit;
  return credit - debit;
}

function sumAccount(lines: JournalLine[], code: BooksAccountCode): number {
  const kind = account(code).kind;
  let debit = 0;
  let credit = 0;
  for (const line of lines) {
    if (line.account !== code) continue;
    debit += line.debit_cents;
    credit += line.credit_cents;
  }
  return signedAmount(kind, debit, credit);
}

function latestMonth(dates: string[]): string {
  let latest = "";
  for (const date of dates) {
    const month = date.slice(0, 7);
    if (month > latest) latest = month;
  }
  return latest;
}

function throughMonth(expenses: BooksExpenseInput[], month: string | null): BooksExpenseInput[] {
  if (!month) return expenses;
  return expenses.filter((expense) => expense.incurred_on.slice(0, 7) <= month);
}

/** Latest month of monthly/usage bills, plus the latest yearly bill per vendor divided by 12. */
export function booksRunRateCents(
  expenses: BooksExpenseInput[],
  category?: string,
  month: string | null = null,
): number {
  const live = throughMonth(expenses, month).filter((expense) => {
    if (expense.status !== "paid" && expense.status !== "due") return false;
    if (category && expense.category !== category) return false;
    return expense.amount_cents > 0;
  });
  const recurring = live.filter(
    (expense) => expense.billing_cycle === "monthly" || expense.billing_cycle === "usage",
  );
  const latest = latestMonth(recurring.map((expense) => expense.incurred_on));
  const monthly = latest
    ? recurring
        .filter((expense) => expense.incurred_on.slice(0, 7) === latest)
        .reduce((sum, expense) => sum + expense.amount_cents, 0)
    : 0;

  const yearlyLatest = new Map<string, BooksExpenseInput>();
  for (const expense of live) {
    if (expense.billing_cycle !== "yearly") continue;
    const key = expense.vendor.trim().toLowerCase();
    const prev = yearlyLatest.get(key);
    if (!prev || expense.incurred_on > prev.incurred_on) yearlyLatest.set(key, expense);
  }
  let yearlyMonthly = 0;
  for (const expense of yearlyLatest.values()) {
    yearlyMonthly += Math.round(expense.amount_cents / 12);
  }
  return monthly + yearlyMonthly;
}

function annualizedPayroll(expenses: BooksExpenseInput[], month: string | null): number {
  const live = throughMonth(expenses, month).filter(
    (expense) =>
      expense.category === "payroll" &&
      (expense.status === "paid" || expense.status === "due") &&
      expense.amount_cents > 0,
  );
  const recurring = live.filter(
    (expense) => expense.billing_cycle === "monthly" || expense.billing_cycle === "usage",
  );
  const latest = latestMonth(recurring.map((expense) => expense.incurred_on));
  const monthly = latest
    ? recurring
        .filter((expense) => expense.incurred_on.slice(0, 7) === latest)
        .reduce((sum, expense) => sum + expense.amount_cents, 0)
    : 0;

  const yearlyLatest = new Map<string, BooksExpenseInput>();
  for (const expense of live) {
    if (expense.billing_cycle !== "yearly") continue;
    const key = expense.vendor.trim().toLowerCase();
    const prev = yearlyLatest.get(key);
    if (!prev || expense.incurred_on > prev.incurred_on) yearlyLatest.set(key, expense);
  }
  let yearly = 0;
  for (const expense of yearlyLatest.values()) yearly += expense.amount_cents;
  return monthly * 12 + yearly;
}

function personName(person: BooksPersonInput): string {
  const preferred = person.preferred_name?.trim();
  if (preferred) return preferred;
  return person.display_name.trim() || person.email;
}

function equityLabel(comp: BooksCompensationInput | null): string {
  if (!comp || comp.equity_type === "none") return "None";
  const parts: string[] = [];
  if (comp.equity_percent != null) parts.push(`${comp.equity_percent}%`);
  if (comp.equity_shares != null) {
    parts.push(`${comp.equity_shares.toLocaleString("en-US")} shares`);
  }
  if (!parts.length) return comp.equity_type;
  return `${parts.join(" · ")} (${comp.equity_type})`;
}

function vestLabel(comp: BooksCompensationInput | null): string {
  if (!comp) return "No schedule";
  if (comp.vesting_months <= 0) return "No vesting";
  const cliff = comp.cliff_months > 0 ? `, ${comp.cliff_months} month cliff` : "";
  return `${comp.vesting_months} months${cliff}`;
}

function sectionFor(person: BooksPersonInput): TeamSheetRow["section"] {
  if (!ACTIVE.has(person.status)) return "former";
  if (person.relationship === "contractor") return "contractor";
  return "team";
}

function buildTeamSheet(
  people: BooksPersonInput[],
  expenses: BooksExpenseInput[],
  month: string | null,
) {
  const rows: TeamSheetRow[] = people.map((person) => {
    const section = sectionFor(person);
    const salary =
      section === "former" ? 0 : Math.max(0, person.compensation?.base_salary_cents ?? 0);
    return {
      person_id: person.id,
      name: personName(person),
      email: person.email,
      title: person.title,
      relationship: person.relationship,
      status: person.status,
      section,
      employment_class: person.compensation?.employment_class ?? null,
      annual_cash_cents: section === "team" ? salary : 0,
      monthly_cash_cents: section === "team" ? Math.round(salary / 12) : 0,
      equity_label: equityLabel(person.compensation),
      equity_percent:
        section === "former" ? null : (person.compensation?.equity_percent ?? null),
      equity_shares:
        section === "former" ? null : (person.compensation?.equity_shares ?? null),
      vest_label: vestLabel(person.compensation),
      start_date: person.start_date ?? person.compensation?.vesting_start ?? null,
      program_share: Boolean(person.head_lead_id),
    };
  });

  const order = { team: 0, contractor: 1, former: 2 };
  const relationshipOrder: Record<string, number> = {
    founder: 0,
    employee: 1,
    intern: 2,
    advisor: 3,
    contractor: 4,
  };
  rows.sort((a, b) => {
    if (order[a.section] !== order[b.section]) return order[a.section] - order[b.section];
    const rel = (relationshipOrder[a.relationship] ?? 9) - (relationshipOrder[b.relationship] ?? 9);
    if (rel !== 0) return rel;
    return a.name.localeCompare(b.name);
  });

  const team = rows.filter((row) => row.section === "team");
  const founders = team.filter((row) => row.relationship === "founder");
  const equityPercent = team.reduce((sum, row) => sum + (row.equity_percent ?? 0), 0);
  const founderEquity = founders.reduce((sum, row) => sum + (row.equity_percent ?? 0), 0);
  const equityShares = team.reduce((sum, row) => sum + (row.equity_shares ?? 0), 0);
  const founderOwnsAll = equityPercent === 0 && equityShares === 0;
  const teamAnnual = team.reduce((sum, row) => sum + row.annual_cash_cents, 0);
  const founderAnnual = founders.reduce((sum, row) => sum + row.annual_cash_cents, 0);
  const ledgerPayroll = annualizedPayroll(expenses, month);

  return {
    rows,
    team_annual_cash_cents: teamAnnual,
    founder_annual_cash_cents: founderAnnual,
    founder_count: founders.length,
    founder_equity_percent: founderOwnsAll ? 100 : Math.round(founderEquity * 1000) / 1000,
    founder_owns_all: founderOwnsAll,
    contractor_count: rows.filter((row) => row.section === "contractor").length,
    equity_percent: Math.round(equityPercent * 1000) / 1000,
    equity_shares: equityShares,
    ledger_payroll_annual_cents: ledgerPayroll,
    payroll_gap_cents: teamAnnual - ledgerPayroll,
  };
}

function totals(lines: JournalLine[]): { debit: number; credit: number } {
  return lines.reduce(
    (sum, line) => ({
      debit: sum.debit + line.debit_cents,
      credit: sum.credit + line.credit_cents,
    }),
    { debit: 0, credit: 0 },
  );
}

export function buildCompanyBooks(input: {
  month: string | null;
  expenses: BooksExpenseInput[];
  revenue: BooksRevenueInput[];
  milestones: BooksMilestoneInput[];
  people: BooksPersonInput[] | null;
  raise: BooksRaiseInput;
}): CompanyBooksPack {
  const journal = postBooksJournal(input);
  const periodLines = journal.filter((line) => inPeriod(line.date, input.month));
  const positionLines = journal.filter((line) => throughPeriod(line.date, input.month));
  const positionTotals = totals(positionLines);

  const pnl = BOOKS_ACCOUNTS.filter(
    (row) => row.kind === "income" || row.kind === "expense",
  ).map((row) => ({
    account: row.code,
    name: row.name,
    amount_cents: sumAccount(periodLines, row.code),
  }));
  const periodRevenue = pnl
    .filter((row) => account(row.account).kind === "income")
    .reduce((sum, row) => sum + row.amount_cents, 0);
  const periodExpense = pnl
    .filter((row) => account(row.account).kind === "expense")
    .reduce((sum, row) => sum + row.amount_cents, 0);

  const cashLines = periodLines.filter((line) => line.account === "1000");
  const cashIn = cashLines.reduce((sum, line) => sum + line.debit_cents, 0);
  const cashOut = cashLines.reduce((sum, line) => sum + line.credit_cents, 0);

  const runRate = booksRunRateCents(input.expenses, undefined, input.month);
  const cashPosition = sumAccount(positionLines, "1000");
  const booksRunway =
    cashPosition > 0 && runRate > 0
      ? Math.round((cashPosition / runRate) * 10) / 10
      : null;
  const founderPaid = Math.max(0, -cashPosition);
  const cashSourceNote =
    sumAccount(positionLines, "2200") > 0
      ? `Investment received ${formatBooksCents(sumAccount(positionLines, "2200"))}. Other cash in is customer payments.`
      : founderPaid > 0
        ? `No investment has been received. Customer payments are the only company cash in. ${formatBooksCents(founderPaid)} of paid bills were covered by the founder, not by a raise.`
        : "No investment has been received. Cash in is customer payments only. Payroll stays at zero until someone is appointed and marked paid.";

  const team = input.people ? buildTeamSheet(input.people, input.expenses, input.month) : null;

  const paidInPeriod = input.expenses.filter(
    (expense) => expense.status === "paid" && inPeriod(expense.incurred_on, input.month),
  );
  const missingReceipts = paidInPeriod.filter((expense) => !expense.invoice_url);
  const stripeMissingCustomer = input.revenue.filter(
    (row) =>
      row.source === "stripe" &&
      (row.category === "beta_subscription" || row.category === "enterprise") &&
      inPeriod(row.received_on, input.month) &&
      !row.stripe_customer_id,
  );
  const nonUsd = [...input.expenses, ...input.revenue].filter(
    (row) => row.currency && row.currency.toUpperCase() !== "USD",
  );

  const checks: BooksCheck[] = [
    {
      id: "balanced",
      label: "Journal balances",
      status: positionTotals.debit === positionTotals.credit ? "tied" : "open",
      detail:
        positionTotals.debit === positionTotals.credit
          ? `Debits and credits both ${formatBooksCents(positionTotals.debit)}.`
          : `Debits ${formatBooksCents(positionTotals.debit)}, credits ${formatBooksCents(positionTotals.credit)}.`,
    },
    {
      id: "receipts",
      label: "Paid bills have a receipt",
      status: missingReceipts.length === 0 ? "tied" : "open",
      detail:
        missingReceipts.length === 0
          ? paidInPeriod.length
            ? `${paidInPeriod.length} paid in this period, each with a receipt.`
            : "No paid bills in this period."
          : missingReceipts.map((expense) => expense.vendor).join(", "),
    },
    {
      id: "customers",
      label: "Stripe revenue names a customer",
      status: stripeMissingCustomer.length === 0 ? "tied" : "open",
      detail:
        stripeMissingCustomer.length === 0
          ? "No Stripe subscription row is missing a customer."
          : `${stripeMissingCustomer.length} Stripe row(s) have no customer id.`,
    },
  ];

  if (team) {
    const equityOpen = team.equity_percent > 100;
    const missingPercent = (input.people ?? []).filter((person) => {
      if (sectionFor(person) !== "team") return false;
      const comp = person.compensation;
      return comp?.equity_type === "percent" && comp.equity_percent == null;
    });
    checks.push({
      id: "equity",
      label: "Team equity stays within 100%",
      status: equityOpen || missingPercent.length > 0 ? "open" : "tied",
      detail: equityOpen
        ? `Active team equity sums to ${team.equity_percent}%.`
        : missingPercent.length
          ? `${missingPercent.map(personName).join(", ")} marked percent with no percent set. Sum is ${team.equity_percent}%.`
          : team.founder_owns_all
            ? "No equity grants are on file. Ownership stays 100% with the founder."
            : `Active team ${team.equity_percent}%. Founders ${team.founder_equity_percent}% across ${team.founder_count}.`,
    });
    checks.push({
      id: "payroll",
      label: "Team annual cash matches booked payroll",
      status:
        team.ledger_payroll_annual_cents === 0 && team.team_annual_cash_cents === 0
          ? "tied"
          : team.payroll_gap_cents === 0
            ? "tied"
            : "open",
      detail:
        team.ledger_payroll_annual_cents === 0 && team.team_annual_cash_cents === 0
          ? "No payroll has been paid. No one is on payroll yet. Head Lead pay stays off the books until someone is appointed and marked paid."
          : team.payroll_gap_cents === 0
            ? `Both ${formatBooksCents(team.team_annual_cash_cents)}.`
            : `Team sheet ${formatBooksCents(team.team_annual_cash_cents)}. Payroll run-rate ${formatBooksCents(team.ledger_payroll_annual_cents)}. Gap ${formatBooksCents(team.payroll_gap_cents)}.`,
    });
    const missingComp = (input.people ?? []).filter(
      (person) =>
        sectionFor(person) === "team" &&
        (person.relationship === "employee" || person.relationship === "intern") &&
        !person.compensation,
    );
    if (missingComp.length) {
      checks.push({
        id: "comp",
        label: "Active team has compensation on file",
        status: "open",
        detail: missingComp.map(personName).join(", "),
      });
    }
  }

  if (nonUsd.length) {
    checks.push({
      id: "currency",
      label: "Books are USD",
      status: "open",
      detail: `${nonUsd.length} row(s) are not USD and are still posted in cents as recorded.`,
    });
  }

  return {
    basis: BASIS,
    month: input.month,
    period_label: periodLabel(input.month),
    balanced: positionTotals.debit === positionTotals.credit,
    debit_cents: positionTotals.debit,
    credit_cents: positionTotals.credit,
    pnl: pnl.filter((row) => row.amount_cents !== 0),
    period_revenue_cents: periodRevenue,
    period_expense_cents: periodExpense,
    period_net_cents: periodRevenue - periodExpense,
    cash_in_cents: cashIn,
    cash_out_cents: cashOut,
    period_cash_cents: cashIn - cashOut,
    cash_movements: cashLines
      .filter((line) => line.debit_cents > 0 || line.credit_cents > 0)
      .map((line) => ({
        date: line.date,
        memo: line.memo,
        direction: line.debit_cents > 0 ? "in" : "out",
        amount_cents: line.debit_cents > 0 ? line.debit_cents : line.credit_cents,
        source_url: line.source_url,
      })),
    position: {
      cash_cents: cashPosition,
      safe_proceeds_cents: sumAccount(positionLines, "2200"),
      deferred_revenue_cents: sumAccount(positionLines, "2100"),
    },
    run_rate_burn_cents: runRate,
    books_runway_months: booksRunway,
    founder_paid_cents: founderPaid,
    cash_source_note: cashSourceNote,
    commitments: input.expenses
      .filter((expense) => expense.status === "due" && expense.amount_cents > 0)
      .map((expense) => ({
        id: expense.id,
        vendor: expense.vendor,
        category: expense.category,
        amount_cents: expense.amount_cents,
        incurred_on: expense.incurred_on.slice(0, 10),
        invoice_url: expense.invoice_url,
      }))
      .sort((a, b) => b.amount_cents - a.amount_cents),
    journal: periodLines,
    team_sheet: team,
    team_sheet_note: input.people
      ? null
      : "Grant people_ops to load the team sheet from People.",
    raise: input.raise,
    checks,
  };
}
