import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getCurrentUser } from "@/lib/auth/session";
import { markStateCurrent } from "@/lib/db/states";
import { createSupabaseServerClient } from "@/lib/db/server";
import {
  isProjectMemorySchemaRelatedError,
  projectMemorySchemaErrorUserMessage,
} from "@/lib/utils/db-setup";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "State ID required" }, { status: 400 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: target, error: targetErr } = await supabase
      .from("states")
      .select("id, project_id, current")
      .eq("id", id)
      .maybeSingle();
    if (targetErr) throw new Error(targetErr.message);
    if (!target) {
      return NextResponse.json({ error: "State not found" }, { status: 404 });
    }
    const { data: prevCurrent } = await supabase
      .from("states")
      .select("id")
      .eq("project_id", String(target.project_id))
      .eq("current", true)
      .maybeSingle();

    const ok = await markStateCurrent(id, user.id);
    if (!ok) {
      return NextResponse.json({ error: "State not found" }, { status: 404 });
    }

    const provPayload = {
      id: crypto.randomUUID(),
      org_id: String(target.project_id),
      project_id: String(target.project_id),
      state_id: String(target.id),
      event_type: "restore",
      actor_user_id: user.id,
      actor_type: "human",
      parent_state_id: prevCurrent?.id ? String(prevCurrent.id) : null,
      child_state_id: String(target.id),
      source_artifact_sha256: null,
      target_artifact_sha256: null,
      lane_key: null,
      ooo_version: null,
      tool_name: "esi-desktop-web-api",
      tool_version: "v1",
      client_surface: "web_manual",
      metadata: {
        previous_current_state_id: prevCurrent?.id ? String(prevCurrent.id) : null,
        restored_state_id: String(target.id),
      },
    };
    const { error: provErr } = await supabase.from("provenance_events").insert(provPayload);
    if (provErr) {
      const msg = String(provErr.message || "");
      const missingProvSchema = /provenance_events|relation .* does not exist|schema cache|PGRST/i.test(msg);
      if (!missingProvSchema) throw new Error(`Failed to write audit trail: ${msg}`);
    }
    const oooInsert: Record<string, unknown> = {
      id: crypto.randomUUID(),
      project_id: String(target.project_id),
      state_id: String(target.id),
      parent_event_id: null,
      event_kind: "decision",
      event_name: "restore_state",
      lane_key: null,
      branch_name: null,
      source_tool: "esi-desktop-web-api",
      source_tool_version: "v1",
      adapter_version: null,
      actor_user_id: user.id,
      actor_type: "human",
      intent: "Restore state as current",
      payload: provPayload.metadata,
      happened_at: new Date().toISOString(),
    };
    const hm =
      provPayload.metadata &&
      typeof (provPayload.metadata as Record<string, unknown>).host_model_id === "string"
        ? String((provPayload.metadata as Record<string, unknown>).host_model_id).trim()
        : "";
    if (hm) oooInsert.host_model_id = hm;
    let { error: oooErr } = await supabase.from("ooo_events").insert(oooInsert);
    if (oooErr && /host_model_id|schema cache|column/i.test(String(oooErr.message || ""))) {
      const { host_model_id: _drop, ...legacy } = oooInsert;
      ({ error: oooErr } = await supabase.from("ooo_events").insert(legacy));
    }
    if (oooErr) {
      const msg = String(oooErr.message || "");
      const missing = /ooo_events|relation .* does not exist|schema cache|PGRST/i.test(msg);
      if (!missing) throw new Error(`Failed to write OOO event: ${msg}`);
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to restore state";
    const message = isProjectMemorySchemaRelatedError(raw)
      ? projectMemorySchemaErrorUserMessage("try again")
      : raw;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
