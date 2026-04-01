import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getCurrentUser } from "@/lib/auth/session";
import { canReadProject, getProjectRole } from "@/lib/db/project-access";
import { listReplayOutcomes } from "@/lib/db/replay";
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
  const limit = Math.max(1, Math.min(500, Number(url.searchParams.get("limit") || 120)));
  try {
    const outcomes = await listReplayOutcomes(projectId, limit);
    return NextResponse.json({
      ok: true,
      role,
      project_id: projectId,
      outcomes,
      total: outcomes.length,
      memory_layer: getMemoryLayerEnvelope({
        surface: "replay_outcomes",
        capabilities: ["outcome_memory", "impact_scope", "failure_learning"],
        projectId,
      }),
      feature_readiness: getFeatureReadiness({
        surface: "replay_outcomes",
        total: outcomes.length,
        internalMin: 1,
        betaMin: 3,
        publicMin: 12,
        note: "Outcomes needs enough real failure/success examples for trust.",
      }),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to load replay outcomes";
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
    return NextResponse.json({ error: "You do not have permission to add outcomes." }, { status: 403 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const summary = String(body.summary || "").trim();
  if (!summary) return NextResponse.json({ error: "summary is required." }, { status: 400 });
  const outcomeType = String(body.outcome_type || "success");
  const impactScope = String(body.impact_scope || "other");
  const severity = String(body.severity || "medium");
  const confidence = String(body.confidence_status || "inferred");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("ooo_outcomes").insert({
    id: crypto.randomUUID(),
    project_id: projectId,
    source_event_id: body.source_event_id ? String(body.source_event_id) : null,
    source_state_id: body.source_state_id ? String(body.source_state_id) : null,
    outcome_type: ["success", "failure", "regression", "blocked", "rollback", "adopted", "rejected"].includes(outcomeType)
      ? outcomeType
      : "success",
    impact_scope: ["geometry", "performance", "cost", "schedule", "safety", "experience", "manufacturing", "other"].includes(impactScope)
      ? impactScope
      : "other",
    severity: ["low", "medium", "high", "critical"].includes(severity) ? severity : "medium",
    confidence_status: ["confirmed", "inferred", "uncertain", "conflicting"].includes(confidence)
      ? confidence
      : "inferred",
    summary,
    details: body.details && typeof body.details === "object" ? body.details : {},
    created_by: user.id,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

