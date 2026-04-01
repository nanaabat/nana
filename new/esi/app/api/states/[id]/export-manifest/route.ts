import { getCurrentUser } from "@/lib/auth/session";
import { getStateById } from "@/lib/db/states";
import { getProjectById } from "@/lib/db/projects";
import { getProjectPointers } from "@/lib/db/import-intents";
import { jsonError, jsonForbiddenModule, jsonOk } from "@/lib/api/http-error";
import { getEffectiveOOOEntitlements, isModuleEnabled } from "@/lib/ooo/entitlements";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user)
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });

  const ent = await getEffectiveOOOEntitlements(user.id);
  if (!isModuleEnabled(ent, "OOO-EXPORT-1")) {
    return jsonForbiddenModule(request, "OOO-EXPORT-1");
  }

  const { id } = await params;
  if (!id)
    return jsonError(request, 400, {
      code: "state_id_required",
      message: "State ID required",
      module: "OOO-EXPORT-1",
    });
  const state = await getStateById(id);
  if (!state)
    return jsonError(request, 404, {
      code: "state_not_found",
      message: "State not found",
      module: "OOO-EXPORT-1",
    });
  const project = await getProjectById(state.project_id, user.id);
  if (!project)
    return jsonError(request, 404, {
      code: "state_not_found",
      message: "State not found",
      module: "OOO-EXPORT-1",
    });

  const pointers = await getProjectPointers(project.id);
  return jsonOk(request, {
    state_id: state.id,
    project_id: project.id,
    lane: state.lane_key,
    current_build_state_id: pointers?.current_build_state_id ?? null,
    lane_heads: {
      model: pointers?.lane_head_model_state_id ?? null,
      drawings: pointers?.lane_head_drawings_state_id ?? null,
      presentation: pointers?.lane_head_presentation_state_id ?? null,
      other: pointers?.lane_head_other_state_id ?? null,
    },
    files:
      state.files?.map((f) => ({
        artifact_role: f.artifact_role,
        original_filename: f.original_filename,
        mime_type: f.mime_type,
        sha256: f.sha256,
        signed_url: f.signed_url ?? null,
      })) ?? [],
    preview_job: state.preview_job ?? null,
  });
}
