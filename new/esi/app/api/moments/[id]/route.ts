import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { deleteProfileMoment } from "@/lib/db/profiles";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const { id } = await context.params;
  if (!id?.trim()) {
    return jsonError(request, 400, { code: "id_required", message: "Moment id required" });
  }

  try {
    await deleteProfileMoment(user.id, id);
    return jsonOk(request, { ok: true });
  } catch (e) {
    return jsonError(request, 503, {
      code: "moment_delete_failed",
      message: e instanceof Error ? e.message : "Could not delete moment",
    });
  }
}
