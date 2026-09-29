import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { ChatMessageValidationError } from "@/lib/chat/message-security";
import {
  addDoudCampusGroupMember,
  createDoudCampusGroup,
  listDoudCampusGroups,
  removeDoudCampusGroupMember,
} from "@/lib/db/douds-lounge";

const GROUP_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function requireGroupEditor(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return {
      ok: false as const,
      response: jsonError(request, 403, { code: "forbidden", message: "Staff only" }),
    };
  }
  return { ok: true as const, admin };
}

export async function GET(request: Request) {
  const gate = await requireGroupEditor(request);
  if (!gate.ok) return gate.response;
  try {
    const groups = await listDoudCampusGroups();
    return jsonOk(request, { groups });
  } catch (e) {
    return jsonError(request, 503, {
      code: "groups_failed",
      message: e instanceof Error ? e.message : "Could not load groups",
    });
  }
}

export async function POST(request: Request) {
  const gate = await requireGroupEditor(request);
  if (!gate.ok) return gate.response;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }
  const action = typeof body.action === "string" ? body.action.trim().toLowerCase() : "";
  try {
    if (action === "create") {
      const name = typeof body.name === "string" ? body.name : "";
      const group = await createDoudCampusGroup(name);
      return jsonOk(request, { group }, { status: 201 });
    }
    const groupId = typeof body.groupId === "string" ? body.groupId.trim() : "";
    const email = typeof body.email === "string" ? body.email : "";
    if (!GROUP_ID_RE.test(groupId)) {
      return jsonError(request, 400, { code: "invalid_group", message: "Group required" });
    }
    if (action === "add_member") {
      await addDoudCampusGroupMember({ groupId, email });
      return jsonOk(request, { ok: true });
    }
    if (action === "remove_member") {
      await removeDoudCampusGroupMember({ groupId, email });
      return jsonOk(request, { ok: true });
    }
    return jsonError(request, 400, { code: "invalid_action", message: "action required" });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not update group";
    if (e instanceof ChatMessageValidationError) {
      return jsonError(request, 400, { code: "invalid_group", message });
    }
    return jsonError(request, 503, { code: "groups_failed", message });
  }
}
