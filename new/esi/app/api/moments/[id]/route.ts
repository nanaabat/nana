import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { deleteProfileMoment, updateProfileMoment } from "@/lib/db/profiles";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const { id } = await context.params;
  if (!id?.trim()) {
    return jsonError(request, 400, { code: "id_required", message: "Moment id required" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  try {
    const moment = await updateProfileMoment(user.id, id, {
      media_object_position:
        typeof body.mediaObjectPosition === "string" ? body.mediaObjectPosition : undefined,
      feed_layout:
        body.feedLayout === "single" || body.feedLayout === "triptych" ? body.feedLayout : undefined,
      archived: typeof body.archived === "boolean" ? body.archived : undefined,
      pinned: typeof body.pinned === "boolean" ? body.pinned : undefined,
    });
    return jsonOk(request, { moment });
  } catch (e) {
    return jsonError(request, 503, {
      code: "moment_update_failed",
      message: e instanceof Error ? e.message : "Could not update moment",
    });
  }
}

/** Hard delete kept for admin/tools. II.I product UI archives instead. */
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
