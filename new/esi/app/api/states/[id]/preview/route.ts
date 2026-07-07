import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";
import type { PreviewJobStatus } from "@/types/state";

const VALID_STATUS: PreviewJobStatus[] = ["pending", "processing", "ready", "degraded", "failed"];

async function getOwnedStateProjectId(stateId: string, userId: string): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data: stateRow, error: stateErr } = await supabase
    .from("states")
    .select("id, project_id")
    .eq("id", stateId)
    .maybeSingle();
  if (stateErr || !stateRow) return null;
  const projectId = String((stateRow as { project_id: string }).project_id);
  const { data: projectRow, error: projectErr } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("owner_id", userId)
    .maybeSingle();
  if (projectErr || !projectRow) return null;
  return projectId;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!id) return NextResponse.json({ error: "State ID required" }, { status: 400 });
  const projectId = await getOwnedStateProjectId(id, user.id);
  if (!projectId) return NextResponse.json({ error: "State not found" }, { status: 404 });

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("state_preview_jobs")
    .select(
      "id, state_id, project_id, source_file_id, status, source_ext, source_mime_type, lane_key, generator_targets, manifest, error_message, created_at, updated_at, completed_at"
    )
    .eq("state_id", id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ job: data ?? null, project_id: projectId });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!id) return NextResponse.json({ error: "State ID required" }, { status: 400 });
  const projectId = await getOwnedStateProjectId(id, user.id);
  if (!projectId) return NextResponse.json({ error: "State not found" }, { status: 404 });

  const body = (await request.json().catch(() => null)) as
    | {
        status?: PreviewJobStatus;
        manifest?: Record<string, unknown>;
        error_message?: string | null;
      }
    | null;
  const status = body?.status;
  if (!status || !VALID_STATUS.includes(status)) {
    return NextResponse.json({ error: "Valid preview status is required" }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: current, error: curErr } = await supabase
    .from("state_preview_jobs")
    .select("id, manifest")
    .eq("state_id", id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (curErr || !current) {
    return NextResponse.json({ error: curErr?.message || "Preview job not found" }, { status: 404 });
  }

  const mergedManifest = {
    ...((current as { manifest?: Record<string, unknown> }).manifest || {}),
    ...(body?.manifest && typeof body.manifest === "object" ? body.manifest : {}),
  };
  const nowIso = new Date().toISOString();
  const { data: updated, error: updErr } = await supabase
    .from("state_preview_jobs")
    .update({
      status,
      manifest: mergedManifest,
      error_message: body?.error_message ?? null,
      completed_at: status === "ready" || status === "degraded" || status === "failed" ? nowIso : null,
      updated_at: nowIso,
    })
    .eq("id", String((current as { id: string }).id))
    .eq("project_id", projectId)
    .select(
      "id, state_id, project_id, source_file_id, status, source_ext, source_mime_type, lane_key, generator_targets, manifest, error_message, created_at, updated_at, completed_at"
    )
    .single();
  if (updErr) return NextResponse.json({ error: updErr.message }, { status: 500 });
  return NextResponse.json({ job: updated });
}
