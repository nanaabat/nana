import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectById } from "@/lib/db/projects";
import { resolveMergeRequest } from "@/lib/db/merge";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; mergeId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId, mergeId } = await params;
  if (!projectId || !mergeId) return NextResponse.json({ error: "Project and merge ID required" }, { status: 400 });

  const project = await getProjectById(projectId, user.id);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const commitMessage = String(body.commit_message || "").trim();
  const branchNameRaw = String(body.branch_name || "").trim();
  const branchName = branchNameRaw
    ? branchNameRaw.replace(/\s+/g, "-").replace(/[^a-zA-Z0-9._-]+/g, "").slice(0, 80)
    : null;
  const choicesRaw = body.choices;
  const choices: Record<string, "left" | "right" | "base"> = {};
  if (choicesRaw && typeof choicesRaw === "object" && !Array.isArray(choicesRaw)) {
    for (const [k, v] of Object.entries(choicesRaw)) {
      const key = String(k || "").trim().toLowerCase();
      const pick = String(v || "").trim().toLowerCase();
      if (!key) continue;
      if (pick === "left" || pick === "right" || pick === "base") choices[key] = pick;
    }
  }

  try {
    const resolved = await resolveMergeRequest(user, {
      projectId,
      mergeRequestId: mergeId,
      commitMessage: commitMessage || `Merge ${mergeId.slice(0, 8)}`,
      choices,
      branchName,
    });
    return NextResponse.json({ ok: true, ...resolved });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to resolve merge";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

