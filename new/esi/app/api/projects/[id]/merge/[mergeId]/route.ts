import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectById } from "@/lib/db/projects";
import { getMergeRequestOwned } from "@/lib/db/merge";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; mergeId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId, mergeId } = await params;
  if (!projectId || !mergeId) return NextResponse.json({ error: "Project and merge ID required" }, { status: 400 });

  const project = await getProjectById(projectId, user.id);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  try {
    const row = await getMergeRequestOwned(user.id, projectId, mergeId);
    if (!row) return NextResponse.json({ error: "Merge request not found" }, { status: 404 });
    return NextResponse.json({ ok: true, merge_request: row });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to load merge request";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

