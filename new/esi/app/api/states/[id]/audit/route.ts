import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: stateId } = await params;
  if (!stateId) return NextResponse.json({ error: "State ID required" }, { status: 400 });

  const supabase = await createSupabaseServerClient();
  const { data: stateRow, error: stateErr } = await supabase
    .from("states")
    .select("id, project_id, projects!inner(owner_id)")
    .eq("id", stateId)
    .eq("projects.owner_id", user.id)
    .maybeSingle();
  if (stateErr) return NextResponse.json({ error: stateErr.message }, { status: 500 });
  if (!stateRow) return NextResponse.json({ error: "State not found" }, { status: 404 });

  const projectId = String(stateRow.project_id || "");
  const { data: events, error: eventsErr } = await supabase
    .from("provenance_events")
    .select(
      "id, event_type, actor_user_id, actor_type, parent_state_id, child_state_id, lane_key, ooo_version, tool_name, tool_version, client_surface, metadata, happened_at, created_at"
    )
    .eq("project_id", projectId)
    .or(`state_id.eq.${stateId},child_state_id.eq.${stateId},parent_state_id.eq.${stateId}`)
    .order("happened_at", { ascending: false })
    .limit(80);
  if (eventsErr) {
    const msg = String(eventsErr.message || "");
    const missing = /provenance_events|relation .* does not exist|schema cache|PGRST/i.test(msg);
    if (missing) {
      return NextResponse.json({ ok: true, state_id: stateId, events: [], total: 0 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  const out = ((events ?? []) as Record<string, unknown>[]).map((e) => ({
    id: String(e.id || ""),
    event_type: String(e.event_type || ""),
    actor_user_id: e.actor_user_id ? String(e.actor_user_id) : null,
    actor_type: String(e.actor_type || ""),
    parent_state_id: e.parent_state_id ? String(e.parent_state_id) : null,
    child_state_id: e.child_state_id ? String(e.child_state_id) : null,
    lane_key: e.lane_key ? String(e.lane_key) : null,
    ooo_version: e.ooo_version ? String(e.ooo_version) : null,
    tool_name: e.tool_name ? String(e.tool_name) : null,
    tool_version: e.tool_version ? String(e.tool_version) : null,
    client_surface: e.client_surface ? String(e.client_surface) : null,
    metadata: e.metadata && typeof e.metadata === "object" ? e.metadata : {},
    happened_at: String(e.happened_at || e.created_at || ""),
    created_at: String(e.created_at || ""),
  }));

  return NextResponse.json({
    ok: true,
    state_id: stateId,
    total: out.length,
    events: out,
  });
}

