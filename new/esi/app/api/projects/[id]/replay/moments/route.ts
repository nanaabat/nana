import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canReadProject, getProjectRole } from "@/lib/db/project-access";
import { listReplayMoments } from "@/lib/db/replay";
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
  const limit = Math.max(1, Math.min(300, Number(url.searchParams.get("limit") || 80)));
  try {
    const moments = await listReplayMoments(projectId, limit);
    return NextResponse.json({
      ok: true,
      role,
      project_id: projectId,
      moments,
      total: moments.length,
      memory_layer: getMemoryLayerEnvelope({
        surface: "replay_moments",
        capabilities: ["timeline", "state_restore_context", "history_read"],
        projectId,
      }),
      feature_readiness: getFeatureReadiness({
        surface: "replay_moments",
        total: moments.length,
        internalMin: 1,
        betaMin: 3,
        publicMin: 10,
        note: "Moments is the baseline replay surface.",
      }),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to load replay moments";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

