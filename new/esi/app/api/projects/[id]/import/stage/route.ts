import { getCurrentUser } from "@/lib/auth/session";
import { getProjectById } from "@/lib/db/projects";
import { createImportIntent } from "@/lib/db/import-intents";
import { mapFileToLane, normalizeExtension, type LaneKey } from "@/lib/import/lane-mapping";
import { buildDeterministicLayout } from "@/lib/import/workspace-layout";
import { jsonError, jsonForbiddenModule, jsonOk } from "@/lib/api/http-error";
import { getEffectiveOOOEntitlements, isModuleEnabled } from "@/lib/ooo/entitlements";

type ScanFile = { relative_path: string; filename: string; sidecar_lane_hint?: LaneKey | null };

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user)
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });

  const ent = await getEffectiveOOOEntitlements(user.id);
  if (!isModuleEnabled(ent, "OOO-MAP-1")) {
    return jsonForbiddenModule(request, "OOO-MAP-1");
  }

  const { id } = await params;
  if (!id)
    return jsonError(request, 400, {
      code: "project_id_required",
      message: "Project ID required",
      module: "OOO-MAP-1",
    });

  const body = (await request.json().catch(() => null)) as
    | { files?: ScanFile[]; source_folder_name?: string | null }
    | null;
  const files = Array.isArray(body?.files) ? body.files : [];
  if (!files.length)
    return jsonError(request, 400, {
      code: "no_files",
      message: "No files provided",
      module: "OOO-MAP-1",
    });

  const project = await getProjectById(id, user.id);
  if (!project)
    return jsonError(request, 404, {
      code: "project_not_found",
      message: "Project not found",
      module: "OOO-MAP-1",
    });

  const mapped = files.map((f) => {
    const ext = normalizeExtension(f.filename);
    const m = mapFileToLane({
      relativePath: f.relative_path,
      filename: f.filename,
      extension: ext,
      sidecarLaneHint: f.sidecar_lane_hint ?? null,
    });
    return {
      relative_path: f.relative_path,
      filename: f.filename,
      extension: ext,
      lane: m.lane,
      confidence: m.confidence,
      reasons: m.reasons,
    };
  });

  const warnings = mapped
    .filter((f) => f.confidence < 0.4)
    .map((f) => `Low confidence mapping for ${f.relative_path} -> ${f.lane}`);

  const intentId = await createImportIntent({
    projectId: id,
    userId: user.id,
    sourceFolderName: body?.source_folder_name ?? null,
    files: mapped,
    warnings,
  });

  const deterministicPreview = buildDeterministicLayout({
    projectTitle: project.title,
    stateLabel: intentId,
    files: mapped,
  });

  return jsonOk(request, {
    commit_intent_id: intentId,
    files: mapped,
    warnings,
    deterministic_preview: deterministicPreview,
  });
}
