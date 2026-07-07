import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createPullRequest, listPullRequests } from "@/lib/db/pull-requests";
import { canReadProject, getProjectRole } from "@/lib/db/project-access";
import { getMemoryLayerEnvelope } from "@/lib/ooo/memory-contract";
import { getFeatureReadiness } from "@/lib/ooo/feature-readiness";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (!canReadProject(role)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  try {
    const pull_requests = await listPullRequests(projectId, user.id);
    return NextResponse.json({
      ok: true,
      role,
      pull_requests,
      memory_layer: getMemoryLayerEnvelope({
        surface: "pull_requests",
        capabilities: ["proposal_review_loop", "approval_gates", "merge_governance"],
        projectId,
      }),
      feature_readiness: getFeatureReadiness({
        surface: "pull_requests",
        total: pull_requests.length,
        internalMin: 1,
        betaMin: 3,
        publicMin: 12,
        note: "PR readiness tracks real review-loop usage over time.",
      }),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to list pull requests";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const title = String(body.title || "").trim();
  const sourceBranch = String(body.source_branch || "main").trim();
  const targetBranch = String(body.target_branch || "main").trim();
  const description = String(body.description || "").trim() || null;
  const approvalsRequired = Number(body.approvals_required || 1);
  if (!title) return NextResponse.json({ error: "Title is required" }, { status: 400 });
  try {
    const pull_request = await createPullRequest(user, {
      projectId,
      sourceBranch,
      targetBranch,
      title,
      description,
      approvalsRequired,
    });
    return NextResponse.json({
      ok: true,
      pull_request,
      memory_layer: getMemoryLayerEnvelope({
        surface: "pull_requests",
        capabilities: ["proposal_review_loop", "approval_gates", "merge_governance"],
        projectId,
      }),
      feature_readiness: getFeatureReadiness({
        surface: "pull_requests",
        total: 1,
        internalMin: 1,
        betaMin: 3,
        publicMin: 12,
        note: "Newly created PR surface starts internal until usage scales.",
      }),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to create pull request";
    const code = /permission|not found|No states found/i.test(msg) ? 400 : 500;
    return NextResponse.json({ error: msg }, { status: code });
  }
}

