import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createSignedUrlForStoragePath, getStateById } from "@/lib/db/states";
import { getProjectById } from "@/lib/db/projects";
import {
  isProjectMemorySchemaRelatedError,
  projectMemorySchemaErrorUserMessage,
} from "@/lib/utils/db-setup";

/**
 * Redirects to a time-limited signed URL for a specific state file.
 * Use when the client needs a stable same-origin URL (e.g. <img src>) even if
 * inline JSON signing failed or URLs expired.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; fileId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: stateId, fileId } = await params;
  if (!stateId || !fileId) {
    return NextResponse.json({ error: "State ID and file ID required" }, { status: 400 });
  }

  try {
    const state = await getStateById(stateId);
    if (!state) {
      return NextResponse.json({ error: "State not found" }, { status: 404 });
    }
    const project = await getProjectById(state.project_id, user.id);
    if (!project) {
      return NextResponse.json({ error: "State not found" }, { status: 404 });
    }
    const file = state.files?.find((f) => f.id === fileId);
    if (!file) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    const effectiveStoragePath = String(file.resolved_storage_path || file.storage_path || "").trim();
    if (!effectiveStoragePath) {
      return NextResponse.json({ error: "File has no storage path" }, { status: 404 });
    }
    const url = await createSignedUrlForStoragePath(effectiveStoragePath);
    if (!url) {
      return NextResponse.json({ error: "Could not sign file URL" }, { status: 502 });
    }
    return NextResponse.redirect(url);
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to load file";
    const message = isProjectMemorySchemaRelatedError(raw)
      ? projectMemorySchemaErrorUserMessage("try again")
      : raw;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
