import { getCurrentUser } from "@/lib/auth/session";
import { getProjectById } from "@/lib/db/projects";
import { createCommitState } from "@/lib/db/states";
import { getImportIntent, markImportIntentSealed, updateProjectPointers } from "@/lib/db/import-intents";
import type { LaneKey } from "@/lib/import/lane-mapping";
import { jsonError, jsonForbiddenModule, jsonOk } from "@/lib/api/http-error";
import { getEffectiveOOOEntitlements, isModuleEnabled } from "@/lib/ooo/entitlements";

function laneHeadsFromMappedFiles(stateId: string, files: Array<{ lane: LaneKey }>) {
  const out: Partial<Record<LaneKey, string>> = {};
  for (const f of files) out[f.lane] = stateId;
  return out;
}

function makePlaceholderFile(filename: string): File {
  const payload = JSON.stringify({ placeholder: true, source: filename }, null, 2);
  return new File([payload], `${filename}.json`, { type: "application/json" });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user)
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });

  const ent = await getEffectiveOOOEntitlements(user.id);
  if (!isModuleEnabled(ent, "OOO-MAP-1") || !isModuleEnabled(ent, "OOO-COMMIT-1")) {
    return jsonForbiddenModule(request, "OOO-MAP-1");
  }
  if (!isModuleEnabled(ent, "OOO-PTR-1")) {
    return jsonForbiddenModule(request, "OOO-PTR-1");
  }

  const { id } = await params;
  if (!id)
    return jsonError(request, 400, {
      code: "project_id_required",
      message: "Project ID required",
      module: "OOO-COMMIT-1",
    });

  const body = (await request.json().catch(() => null)) as
    | {
        commit_intent_id?: string;
        commit_message?: string;
        publish_now?: boolean;
      }
    | null;
  const intentId = String(body?.commit_intent_id ?? "").trim();
  const commitMessage = String(body?.commit_message ?? "Imported folder").trim();
  const publishNow = Boolean(body?.publish_now);
  if (!intentId)
    return jsonError(request, 400, {
      code: "commit_intent_id_required",
      message: "commit_intent_id required",
      module: "OOO-MAP-1",
    });

  const project = await getProjectById(id, user.id);
  if (!project)
    return jsonError(request, 404, {
      code: "project_not_found",
      message: "Project not found",
      module: "OOO-COMMIT-1",
    });

  const intent = await getImportIntent(intentId);
  if (!intent || intent.project_id !== id || intent.created_by !== user.id) {
    return jsonError(request, 404, {
      code: "import_intent_not_found",
      message: "Import intent not found",
      module: "OOO-MAP-1",
    });
  }
  if (intent.status !== "staged") {
    return jsonError(request, 409, {
      code: "import_intent_already_sealed",
      message: "Import intent already sealed",
      module: "OOO-MAP-1",
    });
  }

  const first = intent.files_json[0];
  if (!first)
    return jsonError(request, 400, {
      code: "import_intent_empty",
      message: "No files in import intent",
      module: "OOO-MAP-1",
    });

  const state = await createCommitState(user, {
    projectId: id,
    commitMessage,
    laneKey: first.lane,
    primaryFile: { file: makePlaceholderFile(first.filename), sha256: "pending-import" },
    previewFile: null,
  });

  await markImportIntentSealed(intentId, state.id);
  await updateProjectPointers({
    projectId: id,
    laneHeads: laneHeadsFromMappedFiles(state.id, intent.files_json),
    currentStateId: publishNow ? state.id : null,
  });

  return jsonOk(request, {
    state,
    lane_heads_updated: laneHeadsFromMappedFiles(state.id, intent.files_json),
    current_build_state_id: publishNow ? state.id : null,
  });
}
