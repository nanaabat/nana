import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import {
  createCompanyExpense,
  createCompanyRevenue,
  createFundraisingMilestone,
  fetchFinanceDashboard,
  refreshMonthlyExpenses,
  seedStarterFinance,
  type CompanyRevenueInput,
  type ExpenseInput,
  type FundraisingMilestoneInput,
} from "@/lib/db/company-finance";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "company_finance");
  if (!gate.ok) return gate.response;

  try {
    const dashboard = await fetchFinanceDashboard();
    const view = new URL(request.url).searchParams.get("view");
    if (view === "summary") {
      return jsonOk(request, {
        summary: dashboard.summary,
        due_vendors: dashboard.summary.due_vendors,
      });
    }
    return jsonOk(request, dashboard);
  } catch (e) {
    return jsonError(request, 500, {
      code: "finance_load_failed",
      message: e instanceof Error ? e.message : "Could not load finance",
    });
  }
}

export async function POST(request: Request) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const gate = await requireAdminCapability(request, "company_finance");
  if (!gate.ok) return gate.response;
  const admin = gate.admin;

  let body: {
    kind?: "expense" | "milestone" | "seed" | "refresh_month" | "revenue";
    expense?: ExpenseInput;
    milestone?: FundraisingMilestoneInput;
    revenue?: CompanyRevenueInput;
    refreshDefaults?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  try {
    if (body.kind === "seed") {
      const result = await seedStarterFinance(admin.id, {
        refreshDefaults: Boolean(body.refreshDefaults),
      });
      const dashboard = await fetchFinanceDashboard();
      return jsonOk(request, { ...dashboard, seed: result }, { status: 201 });
    }

    if (body.kind === "refresh_month") {
      const result = await refreshMonthlyExpenses(admin.id);
      const dashboard = await fetchFinanceDashboard();
      return jsonOk(request, { ...dashboard, refresh_month: result }, { status: 201 });
    }

    if (body.kind === "revenue") {
      if (!body.revenue) {
        return jsonError(request, 400, {
          code: "validation_error",
          message: "revenue payload required",
        });
      }
      const { item } = await createCompanyRevenue({
        ...body.revenue,
        source: body.revenue.source ?? "manual",
      });
      return jsonOk(request, { item }, { status: 201 });
    }

    if (body.kind === "milestone") {
      if (!body.milestone) {
        return jsonError(request, 400, {
          code: "validation_error",
          message: "milestone payload required",
        });
      }
      const item = await createFundraisingMilestone(body.milestone, admin.id);
      return jsonOk(request, { item }, { status: 201 });
    }

    if (!body.expense) {
      return jsonError(request, 400, {
        code: "validation_error",
        message: "expense payload required",
      });
    }
    const item = await createCompanyExpense(body.expense, admin.id);
    return jsonOk(request, { item }, { status: 201 });
  } catch (e) {
    return jsonError(request, 400, {
      code: "create_failed",
      message: e instanceof Error ? e.message : "Create failed",
    });
  }
}
