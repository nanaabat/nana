import { getCurrentUser } from "@/lib/auth/session";
import { getStateById } from "@/lib/db/states";
import { getProjectById } from "@/lib/db/projects";
import { jsonError, jsonForbiddenModule, jsonOk } from "@/lib/api/http-error";
import { getEffectiveOOOEntitlements, isModuleEnabled } from "@/lib/ooo/entitlements";

function slugify(s: string): string {
  return String(s)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user)
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });

  const ent = await getEffectiveOOOEntitlements(user.id);
  if (!isModuleEnabled(ent, "OOO-FILE-1")) {
    return jsonForbiddenModule(request, "OOO-FILE-1");
  }

  const { id } = await params;
  if (!id)
    return jsonError(request, 400, {
      code: "state_id_required",
      message: "State ID required",
      module: "OOO-FILE-1",
    });

  const state = await getStateById(id);
  if (!state)
    return jsonError(request, 404, {
      code: "state_not_found",
      message: "State not found",
      module: "OOO-FILE-1",
    });
  const project = await getProjectById(state.project_id, user.id);
  if (!project)
    return jsonError(request, 404, {
      code: "state_not_found",
      message: "State not found",
      module: "OOO-FILE-1",
    });

  const projectSlug = slugify(project.title || "project");
  const lane = state.lane_key || "other";
  const rows =
    state.files?.map((f, idx) => ({
      source_url: f.signed_url ?? null,
      original_filename: f.original_filename,
      artifact_role: f.artifact_role,
      target_path: `workspace/${projectSlug}/${state.id}/${lane}/${f.artifact_role}-${String(idx + 1).padStart(2, "0")}`,
    })) ?? [];

  return jsonOk(request, {
    project_id: project.id,
    state_id: state.id,
    lane,
    files: rows,
  });
}
