import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { listMyForksOfProject } from "@/lib/db/projects";

type RouteContext = { params: Promise<{ id: string }> };

/** Viewer's fork of a parent vault (for Zip rejoin from II.I feed). */
export async function GET(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const { id: parentProjectId } = await context.params;
  if (!parentProjectId?.trim()) {
    return jsonError(request, 400, { code: "id_required", message: "Project id required" });
  }

  try {
    const forks = await listMyForksOfProject(user.id, parentProjectId);
    const fork = forks[0];
    return jsonOk(request, {
      fork: fork
        ? { id: fork.id, title: fork.title, forkParentId: fork.fork_parent_id ?? parentProjectId }
        : null,
    });
  } catch (e) {
    return jsonError(request, 503, {
      code: "fork_lookup_failed",
      message: e instanceof Error ? e.message : "Could not load fork",
    });
  }
}
