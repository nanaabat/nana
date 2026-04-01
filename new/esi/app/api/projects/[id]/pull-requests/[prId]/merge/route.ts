import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { mergePullRequest } from "@/lib/db/pull-requests";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; prId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId, prId } = await params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }
  try {
    const merged = await mergePullRequest(user, {
      projectId,
      prId,
      commitMessage: body.commit_message ? String(body.commit_message) : undefined,
      branchName: body.branch_name ? String(body.branch_name) : null,
    });
    return NextResponse.json({ ok: true, ...merged });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to merge pull request";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

