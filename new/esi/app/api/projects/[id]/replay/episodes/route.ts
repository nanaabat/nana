import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getCurrentUser } from "@/lib/auth/session";
import { canReadProject, getProjectRole } from "@/lib/db/project-access";
import { listReplayEpisodes } from "@/lib/db/replay";
import { createSupabaseServerClient } from "@/lib/db/server";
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
    const episodes = await listReplayEpisodes(projectId, limit);
    return NextResponse.json({
      ok: true,
      role,
      project_id: projectId,
      episodes,
      total: episodes.length,
      memory_layer: getMemoryLayerEnvelope({
        surface: "replay_episodes",
        capabilities: ["narrative_compression", "phase_memory", "timeline_segments"],
        projectId,
      }),
      feature_readiness: getFeatureReadiness({
        surface: "replay_episodes",
        total: episodes.length,
        internalMin: 1,
        betaMin: 2,
        publicMin: 8,
        note: "Episodes is readiness-gated until narrative quality is established.",
      }),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to load replay episodes";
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
  const role = await getProjectRole(projectId, user.id);
  if (!(role === "owner" || role === "maintainer" || role === "reviewer" || role === "contributor")) {
    return NextResponse.json({ error: "You do not have permission to add episodes." }, { status: 403 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const phase = String(body.phase || "").trim();
  const title = String(body.title || "").trim();
  const summary = String(body.summary || "").trim();
  if (!phase || !title || !summary) {
    return NextResponse.json({ error: "phase, title, summary are required." }, { status: 400 });
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("ooo_narrative_episodes").insert({
    id: crypto.randomUUID(),
    project_id: projectId,
    start_event_id: body.start_event_id ? String(body.start_event_id) : null,
    end_event_id: body.end_event_id ? String(body.end_event_id) : null,
    phase: ["exploration", "convergence", "detailing", "validation", "release", "regression"].includes(phase)
      ? phase
      : "exploration",
    title,
    summary,
    confidence_status: ["confirmed", "inferred", "uncertain", "conflicting"].includes(String(body.confidence_status || "inferred"))
      ? String(body.confidence_status)
      : "inferred",
    created_by: user.id,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

