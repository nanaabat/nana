import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import {
  deleteTeamNewsEntry,
  updateTeamNewsEntry,
  type TeamNewsInput,
} from "@/lib/db/team-content";

type Props = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Props) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  const { id } = await params;
  let body: Partial<TeamNewsInput>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  try {
    const item = await updateTeamNewsEntry(id, body);
    return jsonOk(request, { item });
  } catch (e) {
    return jsonError(request, 400, {
      code: "update_failed",
      message: e instanceof Error ? e.message : "Update failed",
    });
  }
}

export async function DELETE(request: Request, { params }: Props) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  const { id } = await params;
  try {
    await deleteTeamNewsEntry(id);
    return jsonOk(request, { ok: true });
  } catch (e) {
    return jsonError(request, 400, {
      code: "delete_failed",
      message: e instanceof Error ? e.message : "Delete failed",
    });
  }
}
