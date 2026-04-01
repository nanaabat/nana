import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canReadProject, getProjectRole } from "@/lib/db/project-access";
import { listReplayEvents } from "@/lib/db/replay";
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
  const limit = Math.max(1, Math.min(500, Number(url.searchParams.get("limit") || 200)));
  try {
    const events = await listReplayEvents(projectId, limit);
    return NextResponse.json({
      ok: true,
      role,
      project_id: projectId,
      events,
      total: events.length,
      memory_layer: getMemoryLayerEnvelope({
        surface: "replay_events",
        capabilities: ["event_stream", "intent_trace", "actor_trace"],
        projectId,
      }),
      feature_readiness: getFeatureReadiness({
        surface: "replay_events",
        total: events.length,
        internalMin: 1,
        betaMin: 5,
        publicMin: 20,
        note: "Events requires stable actor/intent capture quality.",
      }),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to load replay events";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

