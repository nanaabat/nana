import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectById } from "@/lib/db/projects";
import { CommitConflictError, createCommitState } from "@/lib/db/states";
import { createSupabaseServerClient } from "@/lib/db/server";
import {
  isProjectMemorySchemaRelatedError,
  projectMemorySchemaErrorUserMessage,
} from "@/lib/utils/db-setup";
import { parseOtherArtifactsFromFormData } from "@/lib/ooo/parse-other-artifacts-form";
import type { OooVersion, StateLaneKey, StateLineageType } from "@/types/state";

const VALID_LANES: StateLaneKey[] = ["model", "drawings", "presentation", "other"];
const VALID_LINEAGES: StateLineageType[] = [
  "continues",
  "derived_from",
  "restores",
  "forks_from",
];
const VALID_OOO_VERSIONS: OooVersion[] = [
  "auto",
  "moment",
  "echo",
  "trace",
  "snapshot",
  "chronicle",
];

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; setId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: projectId, setId } = await params;
  if (!projectId || !setId) {
    return NextResponse.json({ error: "Project and staging set IDs are required" }, { status: 400 });
  }
  const project = await getProjectById(projectId, user.id);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: stagedSet, error: setErr } = await supabase
    .from("ooo_staged_sets")
    .select("id, project_id, user_id, status, intent_note, base_state_id")
    .eq("id", setId)
    .eq("project_id", projectId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (setErr) return NextResponse.json({ error: setErr.message }, { status: 500 });
  if (!stagedSet || stagedSet.status !== "open") {
    return NextResponse.json({ error: "Open staging set not found." }, { status: 404 });
  }

  const { count: stagedCount, error: stagedCountErr } = await supabase
    .from("ooo_staged_items")
    .select("id", { count: "exact", head: true })
    .eq("staged_set_id", setId)
    .eq("staged", true);
  if (stagedCountErr) return NextResponse.json({ error: stagedCountErr.message }, { status: 500 });
  if (!Number(stagedCount || 0)) {
    return NextResponse.json({ error: "No staged files in this set. Stage at least one file." }, { status: 400 });
  }

  const commitMessage = String(form.get("commit_message") ?? "").trim() || String(stagedSet.intent_note || "").trim();
  if (!commitMessage) {
    return NextResponse.json({ error: "Commit message is required" }, { status: 400 });
  }
  const laneRaw = String(form.get("lane_key") ?? "").trim();
  const laneKey = laneRaw && VALID_LANES.includes(laneRaw as StateLaneKey)
    ? (laneRaw as StateLaneKey)
    : null;
  if (laneRaw && !laneKey) return NextResponse.json({ error: "Invalid lane" }, { status: 400 });

  const parentStateIdRaw = String(form.get("parent_state_id") ?? "").trim();
  const expectedParentStateIdRaw = String(form.get("expected_parent_state_id") ?? "").trim();
  const parentStateId = parentStateIdRaw || (stagedSet.base_state_id ? String(stagedSet.base_state_id) : null);
  const expectedParentStateId = expectedParentStateIdRaw || parentStateId || null;

  const branchNameRaw = String(form.get("branch_name") ?? "").trim();
  const branchName = branchNameRaw
    ? branchNameRaw.replace(/\s+/g, "-").replace(/[^a-zA-Z0-9._-]+/g, "").slice(0, 80)
    : null;
  const lineageRaw = String(form.get("lineage_type") ?? "").trim();
  const lineageType = lineageRaw && VALID_LINEAGES.includes(lineageRaw as StateLineageType)
    ? (lineageRaw as StateLineageType)
    : null;
  if (lineageRaw && !lineageType) {
    return NextResponse.json({ error: "Invalid lineage relationship" }, { status: 400 });
  }
  if (lineageType && !parentStateId) {
    return NextResponse.json(
      { error: "Choose a source state before setting a relationship" },
      { status: 400 }
    );
  }
  const oooVersionRaw = String(form.get("ooo_version") ?? "").trim().toLowerCase();
  const oooVersion: OooVersion | null =
    !oooVersionRaw || oooVersionRaw === "none"
      ? null
      : VALID_OOO_VERSIONS.includes(oooVersionRaw as OooVersion)
        ? (oooVersionRaw as OooVersion)
        : null;
  if (oooVersionRaw && oooVersionRaw !== "none" && !oooVersion) {
    return NextResponse.json({ error: "Invalid OOO version" }, { status: 400 });
  }

  const primaryFile = form.get("primary_file");
  if (!(primaryFile instanceof File) || primaryFile.size <= 0) {
    return NextResponse.json({ error: "Primary file is required" }, { status: 400 });
  }
  const previewFile = form.get("preview_file");
  const primarySha = String(form.get("primary_sha256") ?? "").trim();
  const previewSha = String(form.get("preview_sha256") ?? "").trim();
  const primaryRelativePathRaw = String(form.get("primary_relative_path") ?? "").replace(/\\/g, "/").trim();
  const previewRelativePathRaw = String(form.get("preview_relative_path") ?? "").replace(/\\/g, "/").trim();
  const primaryRelativePath = primaryRelativePathRaw && !primaryRelativePathRaw.includes("..")
    ? primaryRelativePathRaw.replace(/^\/+/, "").slice(0, 500)
    : null;
  const previewRelativePath = previewRelativePathRaw && !previewRelativePathRaw.includes("..")
    ? previewRelativePathRaw.replace(/^\/+/, "").slice(0, 500)
    : null;

  const { otherArtifacts, error: otherParseErr } = parseOtherArtifactsFromFormData(form);
  if (otherParseErr) {
    return NextResponse.json({ error: otherParseErr }, { status: 400 });
  }

  const { data: stagedRows } = await supabase
    .from("ooo_staged_items")
    .select("relative_path, staged, operation")
    .eq("staged_set_id", setId)
    .eq("staged", true);
  const norm = (p: string) =>
    String(p || "")
      .replace(/\\/g, "/")
      .replace(/^\/+/, "")
      .toLowerCase();
  type StRow = { relative_path?: string; operation?: string };
  const stagedNeedBlob = (stagedRows ?? []).filter(
    (r) => String((r as StRow).operation || "modified") !== "deleted"
  );
  const stagedPathSet = new Set(stagedNeedBlob.map((r) => norm(String((r as StRow).relative_path || ""))));
  const primaryNorm = primaryRelativePath ? norm(primaryRelativePath) : norm(primaryFile.name);
  const previewNorm = previewRelativePath
    ? norm(previewRelativePath)
    : previewFile instanceof File && previewFile.size > 0
      ? norm(previewFile.name)
      : "";
  for (const oa of otherArtifacts) {
    const p = oa.sourceRelativePath ? norm(oa.sourceRelativePath) : "";
    if (p && !stagedPathSet.has(p)) {
      return NextResponse.json(
        { error: `Bundled path is not in the staged set: ${oa.sourceRelativePath}` },
        { status: 400 }
      );
    }
  }
  for (const sp of stagedPathSet) {
    if (!sp || sp === primaryNorm || (previewNorm && sp === previewNorm)) continue;
    const covered = otherArtifacts.some((oa) => (oa.sourceRelativePath ? norm(oa.sourceRelativePath) : "") === sp);
    if (!covered) {
      return NextResponse.json(
        {
          error:
            "Every staged file must be included in the commit. Add the missing vault files to the bundle (or unstage them).",
        },
        { status: 400 }
      );
    }
  }

  try {
    const state = await createCommitState(user, {
      projectId,
      commitMessage,
      branchName,
      laneKey,
      oooVersion,
      parentStateId,
      expectedParentStateId,
      lineageType,
      primaryFile: {
        file: primaryFile,
        sha256: primarySha || "pending",
        sourceRelativePath: primaryRelativePath,
      },
      previewFile:
        previewFile instanceof File && previewFile.size > 0
          ? {
              file: previewFile,
              sha256: previewSha || "pending",
              sourceRelativePath: previewRelativePath,
            }
          : null,
      otherArtifacts: otherArtifacts.length ? otherArtifacts : undefined,
    });

    await supabase
      .from("ooo_staged_sets")
      .update({
        status: "committed",
        committed_state_id: state.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", setId)
      .eq("project_id", projectId)
      .eq("user_id", user.id);

    const { error: provErr } = await supabase.from("provenance_events").insert({
      org_id: projectId,
      project_id: projectId,
      state_id: state.id,
      event_type: "commit",
      actor_user_id: user.id,
      actor_type: "human",
      parent_state_id: parentStateId,
      child_state_id: state.id,
      lane_key: laneKey,
      ooo_version: oooVersion,
      tool_name: "esi-stage-api",
      tool_version: "v1",
      client_surface: "web_manual",
      metadata: {
        staging_set_id: setId,
        staging_commit: true,
        staged_items_count: stagedCount ?? 0,
      },
    });
    if (provErr) {
      const msg = String(provErr.message || "");
      const missingProvSchema = /provenance_events|relation .* does not exist|schema cache|PGRST/i.test(msg);
      if (!missingProvSchema) throw new Error(`Failed to write staging audit event: ${msg}`);
    }

    return NextResponse.json({ ok: true, state, staging_set_id: setId, staged_items_count: stagedCount ?? 0 });
  } catch (e) {
    if (e instanceof CommitConflictError) {
      return NextResponse.json(
        {
          error: e.message,
          conflict: {
            expected_parent_state_id: e.expectedParentStateId,
            actual_parent_state_id: e.actualParentStateId,
            current_state_id: e.currentStateId,
          },
        },
        { status: 409 }
      );
    }
    const raw = e instanceof Error ? e.message : "Failed to create state from staging set";
    const message = isProjectMemorySchemaRelatedError(raw)
      ? projectMemorySchemaErrorUserMessage("try again")
      : raw;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

