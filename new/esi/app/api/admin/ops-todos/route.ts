import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import {
  createOpsTodo,
  deleteOpsTodo,
  isOpsTodoCategory,
  isOpsTodoStatus,
  listOpsTodos,
  updateOpsTodo,
  type OpsTodoCategory,
} from "@/lib/db/ops-todos";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const includeDone = url.searchParams.get("include_done") === "1";
  const categoryRaw = url.searchParams.get("category")?.trim() || "";
  const category =
    categoryRaw && isOpsTodoCategory(categoryRaw)
      ? (categoryRaw as OpsTodoCategory)
      : undefined;

  const todos = await listOpsTodos({ includeDone, category });
  return jsonOk(request, { todos });
}

export async function POST(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  let body: {
    action?: string;
    id?: string;
    title?: string;
    category?: string;
    status?: string;
    notes?: string | null;
    due_on?: string | null;
    sort_order?: number;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const action = body.action?.trim() || "create";

  if (action === "create") {
    const title = body.title?.trim() || "";
    const category = body.category?.trim() || "";
    if (!title) {
      return jsonError(request, 400, { code: "missing_title", message: "Title required" });
    }
    if (!isOpsTodoCategory(category)) {
      return jsonError(request, 400, {
        code: "invalid_category",
        message: "Invalid category",
      });
    }
    const todo = await createOpsTodo({
      title,
      category,
      notes: body.notes,
      dueOn: body.due_on,
      createdBy: admin.email,
    });
    if (!todo) {
      return jsonError(request, 502, {
        code: "create_failed",
        message:
          "Could not create todo. Apply migration 20260714150000_esi_ops_todos.sql if missing.",
      });
    }
    return jsonOk(request, { ok: true, todo });
  }

  if (action === "update") {
    const id = body.id?.trim();
    if (!id) {
      return jsonError(request, 400, { code: "missing_id", message: "id required" });
    }
    const patch: {
      title?: string;
      category?: OpsTodoCategory;
      status?: "todo" | "doing" | "done";
      notes?: string | null;
      dueOn?: string | null;
      sortOrder?: number;
    } = {};
    if (body.title !== undefined) patch.title = body.title;
    if (body.category !== undefined) {
      if (!isOpsTodoCategory(body.category)) {
        return jsonError(request, 400, {
          code: "invalid_category",
          message: "Invalid category",
        });
      }
      patch.category = body.category;
    }
    if (body.status !== undefined) {
      if (!isOpsTodoStatus(body.status)) {
        return jsonError(request, 400, {
          code: "invalid_status",
          message: "Invalid status",
        });
      }
      patch.status = body.status;
    }
    if (body.notes !== undefined) patch.notes = body.notes;
    if (body.due_on !== undefined) patch.dueOn = body.due_on;
    if (body.sort_order !== undefined) patch.sortOrder = body.sort_order;

    const todo = await updateOpsTodo({
      id,
      patch,
      updatedBy: admin.email,
    });
    if (!todo) {
      return jsonError(request, 502, {
        code: "update_failed",
        message: "Could not update todo",
      });
    }
    return jsonOk(request, { ok: true, todo });
  }

  if (action === "delete") {
    const id = body.id?.trim();
    if (!id) {
      return jsonError(request, 400, { code: "missing_id", message: "id required" });
    }
    const ok = await deleteOpsTodo(id);
    if (!ok) {
      return jsonError(request, 502, {
        code: "delete_failed",
        message: "Could not delete todo",
      });
    }
    return jsonOk(request, { ok: true });
  }

  return jsonError(request, 400, {
    code: "invalid_action",
    message: 'action must be "create", "update", or "delete"',
  });
}
