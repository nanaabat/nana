import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import {
  deleteCompanyExpense,
  updateCompanyExpense,
  type ExpenseInput,
} from "@/lib/db/company-finance";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Ctx) {
  const gate = await requireAdminCapability(request, "company_finance");
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  if (!id) {
    return jsonError(request, 400, { code: "invalid_id", message: "Expense id required" });
  }

  let body: ExpenseInput;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  try {
    const item = await updateCompanyExpense(id, body, gate.admin.id);
    return jsonOk(request, { item });
  } catch (e) {
    return jsonError(request, 400, {
      code: "update_failed",
      message: e instanceof Error ? e.message : "Update failed",
    });
  }
}

export async function DELETE(request: Request, context: Ctx) {
  const gate = await requireAdminCapability(request, "company_finance");
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  if (!id) {
    return jsonError(request, 400, { code: "invalid_id", message: "Expense id required" });
  }

  try {
    await deleteCompanyExpense(id);
    return jsonOk(request, { ok: true });
  } catch (e) {
    return jsonError(request, 400, {
      code: "delete_failed",
      message: e instanceof Error ? e.message : "Delete failed",
    });
  }
}
