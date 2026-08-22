import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { forkMediaMoment, Ii1MediaForkError } from "@/lib/db/ii1-media-fork";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in to Fork" });
  }

  const { id } = await context.params;
  if (!id?.trim()) {
    return jsonError(request, 400, { code: "id_required", message: "Moment id required" });
  }

  try {
    const moment = await forkMediaMoment(id.trim(), user.id);
    return jsonOk(request, { moment });
  } catch (e) {
    if (e instanceof Ii1MediaForkError) {
      const status =
        e.code === "not_found"
          ? 404
          : e.code === "own_post" || e.code === "forbidden"
            ? 403
            : 400;
      return jsonError(request, status, { code: e.code, message: e.message });
    }
    return jsonError(request, 503, {
      code: "fork_failed",
      message: e instanceof Error ? e.message : "Could not Fork",
    });
  }
}
