import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { fetchFinanceDashboard } from "@/lib/db/company-finance";
import { listPeople } from "@/lib/db/people";
import { listAllCompensation } from "@/lib/db/people-compensation";
import { buildCompanyBooks, type BooksPersonInput } from "@/lib/finance/books";
import { getSeedPrepPlan } from "@/lib/finance/seed-prep";

function currentUtcMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "company_finance");
  if (!gate.ok) return gate.response;

  const raw = new URL(request.url).searchParams.get("month");
  let month: string | null;
  if (!raw || raw === "current") month = currentUtcMonth();
  else if (raw === "all") month = null;
  else if (/^\d{4}-\d{2}$/.test(raw)) month = raw;
  else {
    return jsonError(request, 400, {
      code: "validation_error",
      message: "month must be YYYY-MM, current, or all",
    });
  }

  try {
    const dashboard = await fetchFinanceDashboard();
    let people: BooksPersonInput[] | null = null;
    if (gate.capabilities.includes("people_ops")) {
      const [rows, compensation] = await Promise.all([
        listPeople({ relationship: "all", limit: 500 }),
        listAllCompensation(),
      ]);
      const byPerson = new Map(compensation.map((row) => [row.person_id, row]));
      people = rows.map((person) => {
        const comp = byPerson.get(person.id) ?? null;
        return {
          id: person.id,
          display_name: person.display_name,
          preferred_name: person.preferred_name,
          email: person.email,
          relationship: person.relationship,
          status: person.status,
          title: person.title,
          start_date: person.start_date,
          head_lead_id: person.head_lead_id,
          compensation: comp
            ? {
                employment_class: comp.employment_class,
                base_salary_cents: comp.base_salary_cents,
                equity_type: comp.equity_type,
                equity_percent: comp.equity_percent,
                equity_shares: comp.equity_shares,
                vesting_months: comp.vesting_months,
                cliff_months: comp.cliff_months,
                vesting_start: comp.vesting_start,
              }
            : null,
        };
      });
    }

    const plan = getSeedPrepPlan();
    const summary = dashboard.summary;
    const pack = buildCompanyBooks({
      month,
      expenses: dashboard.expenses,
      revenue: dashboard.revenue,
      milestones: dashboard.milestones,
      people,
      raise: {
        ask_cents: summary.seed_ask_cents,
        raised_cents: summary.seed_raised_cents,
        valuation_cents: summary.seed_valuation_cents,
        equity_pct: summary.seed_equity_pct,
        instrument: summary.seed_instrument,
        safe_status: summary.seed_safe_status,
        raise_runway_months: summary.runway_months_estimate,
        ledger_burn_cents: summary.monthly_burn_cents,
        use_of_funds: plan.use_of_funds.map((line) => ({
          label: line.label,
          pct: line.pct,
          amount_cents: line.amount_cents,
        })),
      },
    });
    return jsonOk(request, pack);
  } catch (e) {
    return jsonError(request, 500, {
      code: "books_load_failed",
      message: e instanceof Error ? e.message : "Could not build books",
    });
  }
}
