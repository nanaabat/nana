import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import {
  deleteCompanyExpense,
  updateCompanyExpense,
  type ExpenseInput,
} from "@/lib/db/company-finance";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Ctx) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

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
    const item = await updateCompanyExpense(id, body, admin.id);
    return jsonOk(request, { item });
  } catch (e) {
    return jsonError(request, 400, {
      code: "update_failed",
      message: e instanceof Error ? e.message : "Update failed",
    });
  }
}

export async function DELETE(request: Request, context: Ctx) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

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
