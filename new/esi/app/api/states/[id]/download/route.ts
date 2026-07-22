import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getSignedDownloadUrl, getStateById } from "@/lib/db/states";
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
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "State ID required" }, { status: 400 });
  }

  try {
    const state = await getStateById(id);
    if (!state) {
      return NextResponse.json({ error: "State not found" }, { status: 404 });
    }
    const project = await getProjectById(state.project_id, user.id);
    if (!project) {
      return NextResponse.json({ error: "State not found" }, { status: 404 });
    }
    const url = new URL(request.url);
    const role = url.searchParams.get("role") === "preview" ? "preview" : "primary";
    const signed = await getSignedDownloadUrl(id, role);
    if (!signed) {
      return NextResponse.json({ error: "Download not available" }, { status: 404 });
    }
    // Desktop / clients that need the original CAD filename without following a redirect.
    if (url.searchParams.get("format") === "json") {
      return NextResponse.json({
        url: signed.url,
        filename: signed.filename,
        state_id: id,
      });
    }
    return NextResponse.redirect(signed.url);
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to create download";
    const message = isProjectMemorySchemaRelatedError(raw)
      ? projectMemorySchemaErrorUserMessage("try again")
      : raw;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
