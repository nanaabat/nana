import { describe, expect, it } from "vitest";
import {
  booksRunRateCents,
  buildCompanyBooks,
  postBooksJournal,
  type BooksExpenseInput,
  type BooksMilestoneInput,
  type BooksPersonInput,
  type BooksRaiseInput,
  type BooksRevenueInput,
} from "@/lib/finance/books";

const raise: BooksRaiseInput = {
  ask_cents: 200_000_000,
  raised_cents: 0,
  valuation_cents: 2_000_000_000,
  equity_pct: 10,
  instrument: "yc_post_money_safe",
  safe_status: "drafting",
  raise_runway_months: 18,
  ledger_burn_cents: 0,
  use_of_funds: [{ label: "Product", pct: 45, amount_cents: 90_000_000 }],
};

function expense(partial: Partial<BooksExpenseInput> & Pick<BooksExpenseInput, "id" | "amount_cents" | "incurred_on" | "status">): BooksExpenseInput {
  return {
    vendor: "Vendor",
    category: "hosting",
    description: "",
    currency: "USD",
    billing_cycle: "monthly",
    invoice_url: "https://receipt.example/1",
    ...partial,
  };
}

function revenue(partial: Partial<BooksRevenueInput> & Pick<BooksRevenueInput, "id" | "amount_cents" | "received_on">): BooksRevenueInput {
  return {
    source: "stripe",
    category: "beta_subscription",
    description: "Beta seat",
    net_cents: null,
    currency: "USD",
    stripe_invoice_id: "in_1",
    stripe_customer_id: "cus_1",
    invoice_url: null,
    ...partial,
  };
}

function person(partial: Partial<BooksPersonInput> & Pick<BooksPersonInput, "id" | "relationship">): BooksPersonInput {
  return {
    display_name: partial.id,
    preferred_name: null,
    email: `${partial.id}@example.com`,
    status: "active",
    title: null,
    start_date: "2026-01-01",
    head_lead_id: null,
    compensation: null,
    ...partial,
  };
}

function safe(partial: Partial<BooksMilestoneInput>): BooksMilestoneInput {
  return {
    id: "safe-1",
    title: "Friends and family",
    round_type: "friends_family",
    raised_amount_cents: 15_000_000,
    status: "closed",
    target_date: null,
    closed_date: "2026-09-15",
    created_at: "2026-09-01T00:00:00.000Z",
    ...partial,
  };
}

function sums(lines: { debit_cents: number; credit_cents: number }[]) {
  return lines.reduce(
    (sum, line) => ({
      debit: sum.debit + line.debit_cents,
      credit: sum.credit + line.credit_cents,
    }),
    { debit: 0, credit: 0 },
  );
}

describe("company books", () => {
  const expenses: BooksExpenseInput[] = [
    expense({
      id: "sep-vercel",
      vendor: "Vercel",
      amount_cents: 2175,
      incurred_on: "2026-09-02",
      status: "paid",
    }),
    expense({
      id: "oct-vercel",
      vendor: "Vercel",
      amount_cents: 2175,
      incurred_on: "2026-10-02",
      status: "paid",
    }),
    expense({
      id: "oct-cursor",
      vendor: "Cursor",
      category: "tools",
      amount_cents: 6375,
      incurred_on: "2026-10-03",
      status: "paid",
    }),
    expense({
      id: "oct-legal-due",
      vendor: "Counsel",
      category: "legal",
      amount_cents: 250_000,
      incurred_on: "2026-10-04",
      status: "due",
      billing_cycle: "one_time",
      invoice_url: null,
    }),
    expense({
      id: "oct-payroll",
      vendor: "Head Lead · Ada",
      category: "payroll",
      description: "Lead share",
      amount_cents: 125_000,
      incurred_on: "2026-10-05",
      status: "paid",
      invoice_url: null,
    }),
    expense({
      id: "jan-payroll",
      vendor: "Head Lead · Ada",
      category: "payroll",
      amount_cents: 50_000,
      incurred_on: "2026-01-05",
      status: "paid",
    }),
    expense({
      id: "planned",
      vendor: "Google Workspace",
      amount_cents: 1400,
      incurred_on: "2026-10-01",
      status: "planned",
    }),
    expense({
      id: "canceled",
      vendor: "Resend",
      category: "email",
      amount_cents: 2000,
      incurred_on: "2026-10-01",
      status: "canceled",
    }),
  ];

  const income: BooksRevenueInput[] = [
    revenue({
      id: "rev-oct",
      amount_cents: 2000,
      net_cents: 1942,
      received_on: "2026-10-06",
    }),
  ];

  const people: BooksPersonInput[] = [
    person({
      id: "founder",
      display_name: "Nana",
      relationship: "founder",
      title: "Founder",
      compensation: {
        employment_class: "founder_equity",
        base_salary_cents: 0,
        equity_type: "percent",
        equity_percent: 80,
        equity_shares: null,
        vesting_months: 48,
        cliff_months: 12,
        vesting_start: "2026-01-01",
      },
    }),
    person({
      id: "eng",
      display_name: "Engineer",
      relationship: "employee",
      title: "Engineer",
      compensation: {
        employment_class: "w2",
        base_salary_cents: 12_000_000,
        equity_type: "options",
        equity_percent: 1,
        equity_shares: 10_000,
        vesting_months: 48,
        cliff_months: 12,
        vesting_start: "2026-03-01",
      },
    }),
    person({
      id: "lead",
      display_name: "Ada",
      relationship: "contractor",
      title: "Head Lead",
      head_lead_id: "lead-1",
      compensation: null,
    }),
    person({
      id: "alum",
      display_name: "Former",
      relationship: "founder",
      status: "alumni",
      compensation: {
        employment_class: "founder_equity",
        base_salary_cents: 9_999_999,
        equity_type: "percent",
        equity_percent: 50,
        equity_shares: null,
        vesting_months: 48,
        cliff_months: 12,
        vesting_start: null,
      },
    }),
  ];

  it("keeps every journal balanced and ignores planned, canceled, and due", () => {
    const lines = postBooksJournal({
      expenses,
      revenue: income,
      milestones: [safe({})],
    });
    const sum = sums(lines);
    expect(sum.debit).toBe(sum.credit);
    const memos = lines.map((line) => line.memo).join(" ");
    expect(memos).not.toContain("Google Workspace");
    expect(memos).not.toContain("Resend");
    expect(memos).not.toContain("Counsel");
    expect(lines.some((line) => line.source_id === "safe-1" && line.account === "2200")).toBe(true);
  });

  it("builds an October investor month from the same rows", () => {
    const pack = buildCompanyBooks({
      month: "2026-10",
      expenses,
      revenue: income,
      milestones: [safe({}), safe({ id: "seed", title: "Seed", status: "planned", raised_amount_cents: 200_000_000, closed_date: null })],
      people,
      raise,
    });

    expect(pack.balanced).toBe(true);
    expect(pack.period_label).toBe("October 2026");
    expect(pack.period_revenue_cents).toBe(2000);
    expect(pack.pnl.find((row) => row.account === "5300")?.amount_cents).toBe(58);
    expect(pack.pnl.find((row) => row.account === "5000")?.amount_cents).toBe(2175 + 6375);
    expect(pack.pnl.find((row) => row.account === "5100")?.amount_cents).toBe(125_000);
    expect(pack.pnl.find((row) => row.account === "5200")).toBeUndefined();
    expect(pack.period_net_cents).toBe(2000 - 58 - 8550 - 125_000);
    expect(pack.cash_in_cents).toBe(1942);
    expect(pack.cash_out_cents).toBe(8550 + 125_000);
    expect(pack.period_cash_cents).toBe(1942 - 133_550);

    expect(pack.position.safe_proceeds_cents).toBe(15_000_000);
    expect(pack.position.deferred_revenue_cents).toBe(0);
    expect(pack.position.cash_cents).toBe(15_000_000 - 2175 - 50_000 - 133_550 + 1942);
    expect(pack.commitments.map((row) => row.vendor)).toEqual(["Counsel"]);

    expect(pack.run_rate_burn_cents).toBe(2175 + 6375 + 125_000);
    expect(pack.team_sheet).not.toBeNull();
    const sheet = pack.team_sheet!;
    expect(sheet.team_annual_cash_cents).toBe(12_000_000);
    expect(sheet.founder_annual_cash_cents).toBe(0);
    expect(sheet.founder_count).toBe(1);
    expect(sheet.founder_equity_percent).toBe(80);
    expect(sheet.equity_percent).toBe(81);
    expect(sheet.equity_shares).toBe(10_000);
    expect(sheet.contractor_count).toBe(1);
    expect(sheet.rows.find((row) => row.person_id === "lead")?.section).toBe("contractor");
    expect(sheet.rows.find((row) => row.person_id === "lead")?.program_share).toBe(true);
    expect(sheet.rows.find((row) => row.person_id === "alum")?.section).toBe("former");
    expect(sheet.rows.find((row) => row.person_id === "alum")?.annual_cash_cents).toBe(0);
    expect(sheet.ledger_payroll_annual_cents).toBe(125_000 * 12);
    expect(sheet.payroll_gap_cents).toBe(12_000_000 - 125_000 * 12);

    const payroll = pack.checks.find((check) => check.id === "payroll");
    expect(payroll?.status).toBe("open");
    const receipts = pack.checks.find((check) => check.id === "receipts");
    expect(receipts?.status).toBe("open");
    expect(receipts?.detail).toContain("Head Lead");
    expect(pack.checks.find((check) => check.id === "balanced")?.status).toBe("tied");
    expect(pack.checks.find((check) => check.id === "equity")?.status).toBe("tied");
    expect(pack.journal.some((line) => line.source_id === "sep-vercel")).toBe(false);
    expect(pack.journal.some((line) => line.source_id === "safe-1")).toBe(false);

    const september = buildCompanyBooks({
      month: "2026-09",
      expenses,
      revenue: income,
      milestones: [safe({})],
      people,
      raise,
    });
    expect(september.period_revenue_cents).toBe(0);
    expect(september.pnl.find((row) => row.account === "5000")?.amount_cents).toBe(2175);
    expect(september.pnl.find((row) => row.account === "5100")).toBeUndefined();
    expect(september.run_rate_burn_cents).toBe(2175);
    expect(september.team_sheet?.ledger_payroll_annual_cents).toBe(50_000 * 12);
    expect(september.position.cash_cents).toBe(15_000_000 - 2175 - 50_000);
  });

  it("annualizes only the latest payroll month and the latest yearly bill per vendor", () => {
    const rows = [
      expense({
        id: "old",
        category: "payroll",
        amount_cents: 100,
        incurred_on: "2026-01-01",
        status: "paid",
      }),
      expense({
        id: "new",
        category: "payroll",
        amount_cents: 200,
        incurred_on: "2026-10-01",
        status: "paid",
      }),
      expense({
        id: "year-old",
        vendor: "Code signing",
        category: "legal",
        billing_cycle: "yearly",
        amount_cents: 12_000,
        incurred_on: "2025-01-01",
        status: "paid",
      }),
      expense({
        id: "year-new",
        vendor: "Code signing",
        category: "legal",
        billing_cycle: "yearly",
        amount_cents: 24_000,
        incurred_on: "2026-01-01",
        status: "paid",
      }),
    ];
    expect(booksRunRateCents(rows, "payroll")).toBe(200);
    expect(booksRunRateCents(rows)).toBe(200 + Math.round(24_000 / 12));
  });

  it("flags equity that sums past 100 percent", () => {
    const pack = buildCompanyBooks({
      month: "2026-10",
      expenses: [],
      revenue: [],
      milestones: [],
      people: [
        person({
          id: "a",
          relationship: "founder",
          compensation: {
            employment_class: "founder_equity",
            base_salary_cents: null,
            equity_type: "percent",
            equity_percent: 70,
            equity_shares: null,
            vesting_months: 48,
            cliff_months: 12,
            vesting_start: null,
          },
        }),
        person({
          id: "b",
          relationship: "advisor",
          compensation: {
            employment_class: "advisor_equity",
            base_salary_cents: null,
            equity_type: "percent",
            equity_percent: 40,
            equity_shares: null,
            vesting_months: 24,
            cliff_months: 0,
            vesting_start: null,
          },
        }),
      ],
      raise,
    });
    expect(pack.team_sheet?.equity_percent).toBe(110);
    expect(pack.checks.find((check) => check.id === "equity")?.status).toBe("open");
  });

  it("treats founder Venmo as the source when no raise and no payroll exist", () => {
    const pack = buildCompanyBooks({
      month: "2026-10",
      expenses: [
        expense({
          id: "vercel",
          vendor: "Vercel",
          amount_cents: 20_000,
          incurred_on: "2026-10-02",
          status: "paid",
        }),
        expense({
          id: "lead-plan",
          vendor: "Head Beta Lead shares",
          category: "payroll",
          amount_cents: 125_000,
          incurred_on: "2026-10-01",
          status: "planned",
          invoice_url: null,
        }),
      ],
      revenue: [
        revenue({ id: "c1", amount_cents: 2000, net_cents: 1942, received_on: "2026-08-06" }),
        revenue({ id: "c2", amount_cents: 2000, net_cents: 1942, received_on: "2026-09-06" }),
        revenue({ id: "c3", amount_cents: 2000, net_cents: 1942, received_on: "2026-10-06" }),
      ],
      milestones: [safe({ id: "seed", title: "Seed", status: "planned", raised_amount_cents: 0, closed_date: null })],
      people: [
        person({
          id: "founder",
          display_name: "Founder",
          relationship: "founder",
          compensation: null,
        }),
      ],
      raise: { ...raise, raised_cents: 0 },
    });

    expect(pack.position.safe_proceeds_cents).toBe(0);
    expect(pack.pnl.find((row) => row.account === "5100")).toBeUndefined();
    expect(pack.founder_paid_cents).toBe(20_000 - 1942 * 3);
    expect(pack.cash_source_note).toMatch(/No investment has been received/);
    expect(pack.cash_source_note).toMatch(/founder/);
    expect(pack.team_sheet?.founder_owns_all).toBe(true);
    expect(pack.team_sheet?.founder_equity_percent).toBe(100);
    expect(pack.team_sheet?.ledger_payroll_annual_cents).toBe(0);
    expect(pack.checks.find((check) => check.id === "payroll")?.status).toBe("tied");
    expect(pack.checks.find((check) => check.id === "equity")?.detail).toMatch(/100%/);
  });

  it("hides the team sheet when People access is missing", () => {
    const pack = buildCompanyBooks({
      month: null,
      expenses: [],
      revenue: [],
      milestones: [],
      people: null,
      raise,
    });
    expect(pack.period_label).toBe("All activity");
    expect(pack.team_sheet).toBeNull();
    expect(pack.team_sheet_note).toMatch(/people_ops/);
  });
});
