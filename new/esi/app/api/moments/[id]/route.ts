import { getCurrentUser } from "@/lib/auth/session";
import { deleteMomentForUser } from "@/lib/db/profiles";
import { jsonError, jsonOk } from "@/lib/api/http-error";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });

  const { id } = await context.params;

  try {
    await deleteMomentForUser(user.id, id);
    return jsonOk(request, { ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to delete moment";
    return jsonError(request, 500, { code: "moment_delete_failed", message });
  }
}
