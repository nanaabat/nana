import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canReadProject, getProjectRole } from "@/lib/db/project-access";
import { listReplayDecisions } from "@/lib/db/replay";
import { getMemoryLayerEnvelope } from "@/lib/ooo/memory-contract";
import { getFeatureReadiness } from "@/lib/ooo/feature-readiness";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (!canReadProject(role)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const url = new URL(request.url);
  const limit = Math.max(1, Math.min(500, Number(url.searchParams.get("limit") || 120)));
  try {
    const decisions = await listReplayDecisions(projectId, limit);
    return NextResponse.json({
      ok: true,
      role,
      project_id: projectId,
      decisions,
      total: decisions.length,
      memory_layer: getMemoryLayerEnvelope({
        surface: "replay_decisions",
        capabilities: ["decision_log", "approval_history", "merge_decisions"],
        projectId,
      }),
      feature_readiness: getFeatureReadiness({
        surface: "replay_decisions",
        total: decisions.length,
        internalMin: 1,
        betaMin: 4,
        publicMin: 15,
        note: "Decisions becomes public when approval/merge traces are dense enough.",
      }),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to load replay decisions";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

