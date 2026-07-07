import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectById } from "@/lib/db/projects";
import { createSupabaseServerClient } from "@/lib/db/server";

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

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }
  const sourceSetId = String(body.source_set_id || "").trim() || null;

  const supabase = await createSupabaseServerClient();
  const { data: openRow, error: openErr } = await supabase
    .from("ooo_staged_sets")
    .select("id")
    .eq("project_id", projectId)
    .eq("user_id", user.id)
    .eq("status", "open")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (openErr) return NextResponse.json({ error: openErr.message }, { status: 500 });
  if (openRow?.id) {
    return NextResponse.json({ ok: true, staging_set_id: String(openRow.id), reopened: false });
  }

  const closedQuery = supabase
    .from("ooo_staged_sets")
    .select("id, base_state_id, intent_note")
    .eq("project_id", projectId)
    .eq("user_id", user.id)
    .in("status", ["committed", "discarded"]);
  const { data: latestClosed, error: closedErr } = sourceSetId
    ? await closedQuery.eq("id", sourceSetId).maybeSingle()
    : await closedQuery.order("updated_at", { ascending: false }).limit(1).maybeSingle();
  if (closedErr) return NextResponse.json({ error: closedErr.message }, { status: 500 });
  if (!latestClosed?.id) {
    return NextResponse.json({ error: "No prior staging set found to reopen." }, { status: 404 });
  }

  const newSetId = crypto.randomUUID();
  const { error: insertSetErr } = await supabase.from("ooo_staged_sets").insert({
    id: newSetId,
    project_id: projectId,
    user_id: user.id,
    status: "open",
    name: null,
    base_state_id: latestClosed.base_state_id ?? null,
    intent_note: latestClosed.intent_note ?? null,
  });
  if (insertSetErr) return NextResponse.json({ error: insertSetErr.message }, { status: 500 });

  const { data: prevItems, error: prevItemsErr } = await supabase
    .from("ooo_staged_items")
    .select("relative_path, operation, role_hint, staged, source_sha256, target_sha256, metadata")
    .eq("staged_set_id", String(latestClosed.id));
  if (prevItemsErr) return NextResponse.json({ error: prevItemsErr.message }, { status: 500 });

  const rows = (prevItems ?? []).map((it) => ({
    id: crypto.randomUUID(),
    staged_set_id: newSetId,
    relative_path: String(it.relative_path || ""),
    operation: (String(it.operation || "modified") as "added" | "modified" | "deleted" | "renamed" | "moved"),
    role_hint: (String(it.role_hint || "other") as "primary" | "preview" | "other"),
    staged: Boolean(it.staged),
    source_sha256: it.source_sha256 ? String(it.source_sha256) : null,
    target_sha256: it.target_sha256 ? String(it.target_sha256) : null,
    metadata: it.metadata && typeof it.metadata === "object" ? it.metadata : {},
  }));
  if (rows.length) {
    const { error: insertItemsErr } = await supabase.from("ooo_staged_items").insert(rows);
    if (insertItemsErr) return NextResponse.json({ error: insertItemsErr.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    reopened: true,
    staging_set_id: newSetId,
    source_set_id: latestClosed.id,
    copied_items: rows.length,
  });
}

