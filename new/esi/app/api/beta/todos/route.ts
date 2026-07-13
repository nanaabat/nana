import { jsonError, jsonOk } from "@/lib/api/http-error";
import { canAccessBetaHub } from "@/lib/beta/hub-access";
import {
  ensureAndListBetaTodos,
  updateBetaTodoStatus,
} from "@/lib/db/beta-hub-todos";

const STATUSES = new Set(["todo", "doing", "done", "skipped"]);
const ROLES = new Set(["tester", "lead"]);

export async function GET(request: Request) {
  const access = await canAccessBetaHub();
  if (!access.ok || !access.email) {
    return jsonError(request, 403, {
      code: "forbidden",
      message: "Beta hub is for beta testers, leads, and staff",
    });
  }

  const url = new URL(request.url);
  const roleParam = url.searchParams.get("role");
  const role =
    roleParam === "lead" && (access.isLead || access.isStaff) ? "lead" : "tester";

  const tester = await ensureAndListBetaTodos({
    userId: access.userId,
    email: access.email,
    role: "tester",
  });

  let lead = null;
  if (access.isLead || access.isStaff) {
    lead = await ensureAndListBetaTodos({
      userId: access.userId,
      email: access.email,
      role: "lead",
    });
  }

  return jsonOk(request, {
    ok: true,
    access: {
      isStaff: access.isStaff,
      isLead: access.isLead || access.isStaff,
      isBetaEngineer: access.isBetaEngineer,
      isInvitee: access.isInvitee,
    },
    active_role: role,
    tester,
    lead,
  });
}

export async function PATCH(request: Request) {
  const access = await canAccessBetaHub();
  if (!access.ok || !access.email) {
    return jsonError(request, 403, {
      code: "forbidden",
      message: "Beta hub is for beta testers, leads, and staff",
    });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const templateKey =
    typeof body.templateKey === "string"
      ? body.templateKey.trim()
      : typeof body.template_key === "string"
        ? body.template_key.trim()
        : "";
  const status = typeof body.status === "string" ? body.status.trim() : "";
  const role = typeof body.role === "string" ? body.role.trim() : "tester";

  if (!templateKey || !STATUSES.has(status) || !ROLES.has(role)) {
    return jsonError(request, 400, {
      code: "invalid_body",
      message: "templateKey, status, and role are required",
    });
  }
  if (role === "lead" && !(access.isLead || access.isStaff)) {
    return jsonError(request, 403, {
      code: "forbidden",
      message: "Lead checklist is for beta leads and staff",
    });
  }

  const updated = await updateBetaTodoStatus({
    email: access.email,
    role: role as "tester" | "lead",
    templateKey,
    status: status as "todo" | "doing" | "done" | "skipped",
  });

  if (!updated) {
    return jsonError(request, 502, {
      code: "update_failed",
      message:
        "Could not update todo. Apply migration 20260721120000_beta_hub_todos_reports.sql if missing.",
    });
  }

  return jsonOk(request, { ok: true, todo: updated });
}
