import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectById, getProjectForMember } from "@/lib/db/projects";
import { CommitConflictError, createCommitState, listStatesForProject } from "@/lib/db/states";
import {
  isProjectMemorySchemaRelatedError,
  projectMemorySchemaErrorUserMessage,
} from "@/lib/utils/db-setup";
import { parseOtherArtifactsFromFormData } from "@/lib/ooo/parse-other-artifacts-form";
import { hostModelIdFromRequest } from "@/lib/ooo/host-model-pref";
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

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }

  try {
    const project = await getProjectForMember(id, user.id);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    const states = await listStatesForProject(id, { userId: user.id });
    return NextResponse.json(states);
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to load states";
    const message = isProjectMemorySchemaRelatedError(raw)
      ? projectMemorySchemaErrorUserMessage("refresh")
      : raw;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const commitMessage = String(form.get("commit_message") ?? "").trim();
  if (!commitMessage) {
    return NextResponse.json({ error: "Commit message is required" }, { status: 400 });
  }

  const laneRaw = String(form.get("lane_key") ?? "").trim();
  const laneKey = laneRaw
    ? ((VALID_LANES.includes(laneRaw as StateLaneKey) ? laneRaw : "") as
        | StateLaneKey
        | "")
    : "";
  if (laneRaw && !laneKey) {
    return NextResponse.json({ error: "Invalid lane" }, { status: 400 });
  }

  const parentStateIdRaw = String(form.get("parent_state_id") ?? "").trim();
  const parentStateId = parentStateIdRaw || null;
  const branchNameRaw = String(form.get("branch_name") ?? "").trim();
  const branchName = branchNameRaw
    ? branchNameRaw.replace(/\s+/g, "-").replace(/[^a-zA-Z0-9._-]+/g, "").slice(0, 80)
    : null;

  const oooVersionRaw = String(form.get("ooo_version") ?? "").trim().toLowerCase();
  /** `none` or empty = no OOO tag on the state (desktop simplified picker). */
  const oooVersion: OooVersion | null =
    !oooVersionRaw || oooVersionRaw === "none"
      ? null
      : VALID_OOO_VERSIONS.includes(oooVersionRaw as OooVersion)
        ? (oooVersionRaw as OooVersion)
        : null;
  if (oooVersionRaw && oooVersionRaw !== "none" && !oooVersion) {
    return NextResponse.json({ error: "Invalid OOO version" }, { status: 400 });
  }

  const lineageRaw = String(form.get("lineage_type") ?? "").trim();
  const lineageType = lineageRaw
    ? ((VALID_LINEAGES.includes(lineageRaw as StateLineageType)
        ? lineageRaw
        : "") as StateLineageType | "")
    : "";
  if (lineageRaw && !lineageType) {
    return NextResponse.json({ error: "Invalid lineage relationship" }, { status: 400 });
  }
  if (lineageType && !parentStateId) {
    return NextResponse.json(
      { error: "Choose a source state before setting a relationship" },
      { status: 400 }
    );
  }

  const primaryMode = String(form.get("primary_mode") ?? "").trim().toLowerCase();
  const primaryFile = form.get("primary_file");
  const primaryHashAlgo = String(form.get("primary_hash_algo") ?? "sha256").trim().toLowerCase();
  const primaryBlobHash = String(form.get("primary_blob_hash") ?? "").trim().toLowerCase();
  const primaryByteSize = Number(form.get("primary_byte_size") ?? 0) || 0;
  const primaryFilename = String(form.get("primary_filename") ?? "").trim();
  const primaryMimeType = String(form.get("primary_mime_type") ?? "").trim();
  const primaryAllowMissingBlob = String(form.get("primary_allow_missing_blob") ?? "").trim() === "1";
  if (primaryMode === "cas_ref") {
    if (primaryHashAlgo !== "sha256" || !primaryBlobHash) {
      return NextResponse.json({ error: "Invalid primary CAS reference" }, { status: 400 });
    }
  } else if (!(primaryFile instanceof File) || primaryFile.size <= 0) {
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
  const expectedParentStateIdRaw = String(form.get("expected_parent_state_id") ?? "").trim();
  const expectedParentStateId = expectedParentStateIdRaw || null;

  const { otherArtifacts, error: otherParseErr } = parseOtherArtifactsFromFormData(form);
  if (otherParseErr) {
    return NextResponse.json({ error: otherParseErr }, { status: 400 });
  }

  try {
    const state = await createCommitState(user, {
      projectId: id,
      commitMessage,
      branchName,
      laneKey: (laneKey as StateLaneKey) || null,
      oooVersion,
      hostModelId: hostModelIdFromRequest(request),
      parentStateId,
      expectedParentStateId,
      lineageType: (lineageType as StateLineageType) || null,
      primaryFile:
        primaryMode === "cas_ref"
          ? {
              file: null,
              sha256: primaryBlobHash || primarySha || "pending",
              hashAlgo: "sha256",
              byteSize: primaryByteSize > 0 ? primaryByteSize : null,
              filename: primaryFilename || null,
              mimeType: primaryMimeType || null,
              allowMissingBlob: primaryAllowMissingBlob,
              sourceRelativePath: primaryRelativePath,
            }
          : {
              file: primaryFile as File,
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
    return NextResponse.json({ state });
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
    const raw = e instanceof Error ? e.message : "Failed to create state";
    const message = isProjectMemorySchemaRelatedError(raw)
      ? projectMemorySchemaErrorUserMessage("try again")
      : raw;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
