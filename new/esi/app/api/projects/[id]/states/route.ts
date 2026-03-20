import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectById } from "@/lib/db/projects";
import { createCommitState, listStatesForProject } from "@/lib/db/states";
import {
  isProjectMemorySchemaRelatedError,
  projectMemorySchemaErrorUserMessage,
} from "@/lib/utils/db-setup";
import type { StateLaneKey, StateLineageType } from "@/types/state";

const VALID_LANES: StateLaneKey[] = ["model", "drawings", "presentation", "other"];
const VALID_LINEAGES: StateLineageType[] = [
  "continues",
  "derived_from",
  "restores",
  "forks_from",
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
    const project = await getProjectById(id, user.id);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    const states = await listStatesForProject(id);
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

  const primaryFile = form.get("primary_file");
  if (!(primaryFile instanceof File) || primaryFile.size <= 0) {
    return NextResponse.json({ error: "Primary file is required" }, { status: 400 });
  }

  const previewFile = form.get("preview_file");
  const primarySha = String(form.get("primary_sha256") ?? "").trim();
  const previewSha = String(form.get("preview_sha256") ?? "").trim();

  try {
    const state = await createCommitState(user, {
      projectId: id,
      commitMessage,
      laneKey: (laneKey as StateLaneKey) || null,
      parentStateId,
      lineageType: (lineageType as StateLineageType) || null,
      primaryFile: {
        file: primaryFile,
        sha256: primarySha || "pending",
      },
      previewFile:
        previewFile instanceof File && previewFile.size > 0
          ? {
              file: previewFile,
              sha256: previewSha || "pending",
            }
          : null,
    });
    return NextResponse.json({ state });
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to create state";
    const message = isProjectMemorySchemaRelatedError(raw)
      ? projectMemorySchemaErrorUserMessage("try again")
      : raw;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
