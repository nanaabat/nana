import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { getComposerContextMetricsForProject } from "@/lib/db/composer-context";
import { getProjectById } from "@/lib/db/projects";
import {
  isProjectMemorySchemaRelatedError,
  projectMemorySchemaErrorUserMessage,
} from "@/lib/utils/db-setup";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const { id } = await params;
  if (!id) {
    return jsonError(request, 400, { code: "bad_request", message: "Project ID required" });
  }

  try {
    const project = await getProjectById(id, user.id);
    if (!project) {
      return jsonError(request, 404, { code: "not_found", message: "Project not found" });
    }
    const metrics = await getComposerContextMetricsForProject(id);
    return jsonOk(request, metrics);
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to load composer context";
    const message = isProjectMemorySchemaRelatedError(raw)
      ? projectMemorySchemaErrorUserMessage("refresh")
      : raw;
    return jsonError(request, 500, { code: "server_error", message });
  }
}
