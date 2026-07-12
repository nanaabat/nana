import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import {
  deleteFundraisingMilestone,
  updateFundraisingMilestone,
  type FundraisingMilestoneInput,
} from "@/lib/db/company-finance";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Ctx) {
  const gate = await requireAdminCapability(request, "company_finance");
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  if (!id) {
    return jsonError(request, 400, { code: "invalid_id", message: "Milestone id required" });
  }

  let body: FundraisingMilestoneInput;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  try {
    const item = await updateFundraisingMilestone(id, body, gate.admin.id);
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
    return jsonError(request, 400, { code: "invalid_id", message: "Milestone id required" });
  }

  try {
    await deleteFundraisingMilestone(id);
    return jsonOk(request, { ok: true });
  } catch (e) {
    return jsonError(request, 400, {
      code: "delete_failed",
      message: e instanceof Error ? e.message : "Delete failed",
    });
  }
}
