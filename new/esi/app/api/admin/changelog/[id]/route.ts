import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import {
  deleteChangelogEntry,
  updateChangelogEntry,
  type ChangelogInput,
} from "@/lib/db/team-content";

type Props = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Props) {
  const gate = await requireAdminCapability(request, "changelog_publish");
  if (!gate.ok) return gate.response;

  const { id } = await params;
  let body: Partial<ChangelogInput>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  try {
    const item = await updateChangelogEntry(id, body);
    return jsonOk(request, { item });
  } catch (e) {
    return jsonError(request, 400, {
      code: "update_failed",
      message: e instanceof Error ? e.message : "Update failed",
    });
  }
}

export async function DELETE(request: Request, { params }: Props) {
  const gate = await requireAdminCapability(request, "changelog_publish");
  if (!gate.ok) return gate.response;

  const { id } = await params;
  try {
    await deleteChangelogEntry(id);
    return jsonOk(request, { ok: true });
  } catch (e) {
    return jsonError(request, 400, {
      code: "delete_failed",
      message: e instanceof Error ? e.message : "Delete failed",
    });
  }
}
