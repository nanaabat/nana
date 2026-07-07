import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectRole } from "@/lib/db/project-access";
import { createSupabaseServerClient } from "@/lib/db/server";
import { listProjectConstraints } from "@/lib/db/replay";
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
  if (role === "none") return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const url = new URL(request.url);
  const limit = Math.max(1, Math.min(300, Number(url.searchParams.get("limit") || 150)));
  try {
    const constraints = await listProjectConstraints(projectId, limit);
    return NextResponse.json({
      ok: true,
      role,
      project_id: projectId,
      constraints,
      total: constraints.length,
      memory_layer: getMemoryLayerEnvelope({
        surface: "constraints",
        capabilities: ["constraint_memory", "policy_context", "active_constraints"],
        projectId,
      }),
      feature_readiness: getFeatureReadiness({
        surface: "constraints",
        total: constraints.length,
        internalMin: 1,
        betaMin: 3,
        publicMin: 10,
        note: "Constraints requires enough active policy data to guide merges.",
      }),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to load constraints";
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
    return NextResponse.json({ error: "You do not have permission to add constraints." }, { status: 403 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const constraintType = String(body.constraint_type || "").trim();
  const title = String(body.title || "").trim();
  if (!constraintType || !title) {
    return NextResponse.json({ error: "constraint_type and title are required." }, { status: 400 });
  }
  const supabase = await createSupabaseServerClient();
  const insert = {
    id: crypto.randomUUID(),
    project_id: projectId,
    state_id: body.state_id ? String(body.state_id) : null,
    constraint_type: constraintType,
    title,
    description: body.description ? String(body.description) : null,
    value_json: body.value_json && typeof body.value_json === "object" ? body.value_json : {},
    severity: ["low", "medium", "high", "critical"].includes(String(body.severity || "medium"))
      ? String(body.severity)
      : "medium",
    source: ["human", "system", "agent"].includes(String(body.source || "human"))
      ? String(body.source)
      : "human",
    active: body.active !== false,
    created_by: user.id,
  };
  const { error } = await supabase.from("ooo_constraints").insert(insert);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

