import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectById } from "@/lib/db/projects";
import { createSupabaseServerClient } from "@/lib/db/server";
import { getMemoryLayerEnvelope } from "@/lib/ooo/memory-contract";
import { getFeatureReadiness } from "@/lib/ooo/feature-readiness";

type StageItemPayload = {
  relative_path: string;
  operation?: "added" | "modified" | "deleted" | "renamed" | "moved";
  role_hint?: "primary" | "preview" | "other";
  staged?: boolean;
  source_sha256?: string | null;
  target_sha256?: string | null;
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  if (!projectId) return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  const project = await getProjectById(projectId, user.id);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const supabase = await createSupabaseServerClient();
  const { data: setRow, error: setErr } = await supabase
    .from("ooo_staged_sets")
    .select("id, project_id, user_id, status, name, base_state_id, intent_note, committed_state_id, created_at, updated_at")
    .eq("project_id", projectId)
    .eq("user_id", user.id)
    .eq("status", "open")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (setErr) return NextResponse.json({ error: setErr.message }, { status: 500 });

  const { data: historyRows, error: historyErr } = await supabase
    .from("ooo_staged_sets")
    .select("id, status, intent_note, committed_state_id, created_at, updated_at")
    .eq("project_id", projectId)
    .eq("user_id", user.id)
    .in("status", ["committed", "discarded"])
    .order("updated_at", { ascending: false })
    .limit(5);
  if (historyErr) return NextResponse.json({ error: historyErr.message }, { status: 500 });

  const historyWithCounts: Array<Record<string, unknown>> = [];
  for (const row of historyRows ?? []) {
    const setId = String((row as Record<string, unknown>).id || "");
    let stagedCount = 0;
    let totalCount = 0;
    if (setId) {
      const [stagedRes, totalRes] = await Promise.all([
        supabase
          .from("ooo_staged_items")
          .select("id", { count: "exact", head: true })
          .eq("staged_set_id", setId)
          .eq("staged", true),
        supabase
          .from("ooo_staged_items")
          .select("id", { count: "exact", head: true })
          .eq("staged_set_id", setId),
      ]);
      if (!stagedRes.error) stagedCount = Number(stagedRes.count || 0);
      if (!totalRes.error) totalCount = Number(totalRes.count || 0);
    }
    historyWithCounts.push({
      ...row,
      staged_items_count: stagedCount,
      total_items_count: totalCount,
    });
  }

  if (!setRow) {
    return NextResponse.json({
      ok: true,
      staging_set: null,
      staging_history: historyWithCounts,
      memory_layer: getMemoryLayerEnvelope({
        surface: "staging",
        capabilities: ["intent_packaging", "selective_commit", "audit_ready_precommit"],
        projectId,
      }),
      feature_readiness: getFeatureReadiness({
        surface: "staging",
        total: historyWithCounts.length,
        internalMin: 1,
        betaMin: 3,
        publicMin: 10,
        note: "Staging readiness is based on closed-set usage depth.",
      }),
    });
  }

  const { data: items, error: itemsErr } = await supabase
    .from("ooo_staged_items")
    .select("id, staged_set_id, relative_path, operation, role_hint, staged, source_sha256, target_sha256, metadata, created_at, updated_at")
    .eq("staged_set_id", String(setRow.id))
    .order("updated_at", { ascending: false });
  if (itemsErr) return NextResponse.json({ error: itemsErr.message }, { status: 500 });

  return NextResponse.json({
    ok: true,
    staging_set: {
      ...setRow,
      items: items ?? [],
    },
    staging_history: historyWithCounts,
    memory_layer: getMemoryLayerEnvelope({
      surface: "staging",
      capabilities: ["intent_packaging", "selective_commit", "audit_ready_precommit"],
      projectId,
    }),
    feature_readiness: getFeatureReadiness({
      surface: "staging",
      total: (items ?? []).length + historyWithCounts.length,
      internalMin: 1,
      betaMin: 3,
      publicMin: 10,
      note: "Staging readiness tracks active plus historical set density.",
    }),
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  if (!projectId) return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  const project = await getProjectById(projectId, user.id);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const intentNote = String(body.intent_note || "").trim();
  const baseStateId = String(body.base_state_id || "").trim() || null;
  const itemsRaw = Array.isArray(body.items) ? (body.items as StageItemPayload[]) : [];
  const items = itemsRaw
    .map((x) => ({
      relative_path: String(x.relative_path || "").replace(/\\/g, "/").trim().replace(/^\/+/, "").slice(0, 500),
      operation:
        x.operation && ["added", "modified", "deleted", "renamed", "moved"].includes(String(x.operation))
          ? (String(x.operation) as StageItemPayload["operation"])
          : "modified",
      role_hint:
        x.role_hint && ["primary", "preview", "other"].includes(String(x.role_hint))
          ? (String(x.role_hint) as StageItemPayload["role_hint"])
          : "other",
      staged: x.staged !== false,
      source_sha256: x.source_sha256 ? String(x.source_sha256).trim().toLowerCase() : null,
      target_sha256: x.target_sha256 ? String(x.target_sha256).trim().toLowerCase() : null,
    }))
    .filter((x) => x.relative_path);

  const supabase = await createSupabaseServerClient();
  let { data: setRow, error: setErr } = await supabase
    .from("ooo_staged_sets")
    .select("id")
    .eq("project_id", projectId)
    .eq("user_id", user.id)
    .eq("status", "open")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (setErr) return NextResponse.json({ error: setErr.message }, { status: 500 });

  if (!setRow) {
    const newId = crypto.randomUUID();
    const { error: createErr } = await supabase.from("ooo_staged_sets").insert({
      id: newId,
      project_id: projectId,
      user_id: user.id,
      status: "open",
      name: null,
      base_state_id: baseStateId,
      intent_note: intentNote || null,
    });
    if (createErr) return NextResponse.json({ error: createErr.message }, { status: 500 });
    setRow = { id: newId };
  } else {
    const { error: updSetErr } = await supabase
      .from("ooo_staged_sets")
      .update({
        base_state_id: baseStateId,
        intent_note: intentNote || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", String(setRow.id));
    if (updSetErr) return NextResponse.json({ error: updSetErr.message }, { status: 500 });
  }

  const setId = String(setRow.id);
  for (const item of items) {
    const { error: upsertErr } = await supabase.from("ooo_staged_items").upsert(
      {
        id: crypto.randomUUID(),
        staged_set_id: setId,
        relative_path: item.relative_path,
        operation: item.operation,
        role_hint: item.role_hint,
        staged: item.staged,
        source_sha256: item.source_sha256,
        target_sha256: item.target_sha256,
        metadata: {},
        updated_at: new Date().toISOString(),
      },
      { onConflict: "staged_set_id,relative_path", ignoreDuplicates: false }
    );
    if (upsertErr) return NextResponse.json({ error: upsertErr.message }, { status: 500 });
  }

  const { data: outItems } = await supabase
    .from("ooo_staged_items")
    .select("id, staged_set_id, relative_path, operation, role_hint, staged, source_sha256, target_sha256, metadata, created_at, updated_at")
    .eq("staged_set_id", setId)
    .order("updated_at", { ascending: false });

  return NextResponse.json({
    ok: true,
    staging_set: {
      id: setId,
      project_id: projectId,
      user_id: user.id,
      status: "open",
      base_state_id: baseStateId,
      intent_note: intentNote || null,
      items: outItems ?? [],
    },
    memory_layer: getMemoryLayerEnvelope({
      surface: "staging",
      capabilities: ["intent_packaging", "selective_commit", "audit_ready_precommit"],
      projectId,
    }),
    feature_readiness: getFeatureReadiness({
      surface: "staging",
      total: (outItems ?? []).length,
      internalMin: 1,
      betaMin: 3,
      publicMin: 10,
      note: "Staging readiness increases with recurring selective commits.",
    }),
  });
}

