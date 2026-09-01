import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canGosSealVault, getProjectRole } from "@/lib/db/project-access";
import { setCurrentGitSeal } from "@/lib/db/vault-sheets";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (!canGosSealVault(role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let body: {
    sheet_key?: string;
    commit_sha?: string;
    branch?: string;
    repo_path?: string;
    message?: string;
    git_remote_url?: string;
    git_default_branch?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const sheetKey = String(body.sheet_key || "").trim();
  const commitSha = String(body.commit_sha || "").trim();
  if (!sheetKey || !commitSha) {
    return NextResponse.json({ error: "sheet_key and commit_sha required" }, { status: 400 });
  }

  try {
    const sheet = await setCurrentGitSeal({
      projectId,
      ownerId: user.id,
      sheetKey,
      actorUserId: user.id,
      gitRemoteUrl: body.git_remote_url,
      gitDefaultBranch: body.git_default_branch,
      gitRef: {
        commit_sha: commitSha,
        branch: body.branch,
        repo_path: body.repo_path,
        message: body.message,
      },
    });
    return NextResponse.json({ ok: true, sheet });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to register code sheet";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
