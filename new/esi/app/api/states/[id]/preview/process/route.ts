import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getStateById } from "@/lib/db/states";
import { getProjectById } from "@/lib/db/projects";
import { createSupabaseServerClient } from "@/lib/db/server";
import { buildPreviewPlan } from "@/lib/ooo/preview-planner";
import type { PreviewJobStatus } from "@/types/state";

type PreviewJobRow = {
  id: string;
  status: PreviewJobStatus;
  manifest: Record<string, unknown> | null;
};

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!id) return NextResponse.json({ error: "State ID required" }, { status: 400 });

  const state = await getStateById(id);
  if (!state) return NextResponse.json({ error: "State not found" }, { status: 404 });
  const project = await getProjectById(state.project_id, user.id);
  if (!project) return NextResponse.json({ error: "State not found" }, { status: 404 });

  const primary = (state.files || []).find((f) => f.artifact_role === "primary") || null;
  if (!primary) {
    return NextResponse.json({ error: "Primary file missing for this state" }, { status: 400 });
  }

  const plan = buildPreviewPlan({
    filename: primary.original_filename,
    mimeType: primary.mime_type,
    laneKey: state.lane_key ?? null,
    sourceHash: primary.sha256,
  });

  const supabase = await createSupabaseServerClient();
  const { data: existing, error: existingErr } = await supabase
    .from("state_preview_jobs")
    .select("id, status, manifest")
    .eq("state_id", state.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existingErr) return NextResponse.json({ error: existingErr.message }, { status: 500 });

  const shouldReadyInline = plan.generator_targets.includes("desktop-inline");
  const nextStatus: PreviewJobStatus = shouldReadyInline
    ? "ready"
    : plan.status === "degraded"
      ? "degraded"
      : "processing";
  const nextManifest = {
    ...(existing?.manifest && typeof existing.manifest === "object" ? existing.manifest : {}),
    ...plan.manifest,
    source_file_id: primary.id,
    source_storage_path: primary.storage_path,
    source_original_filename: primary.original_filename,
    source_mime_type: primary.mime_type,
    source_sha256: primary.sha256,
    inline_preview_url: shouldReadyInline ? primary.signed_url ?? null : null,
    processing_note: shouldReadyInline
      ? "Using inline preview from source artifact."
      : "Queued for deterministic preview generation worker.",
  };

  let row: PreviewJobRow | null = null;
  if (existing?.id) {
    const { data, error } = await supabase
      .from("state_preview_jobs")
      .update({
        status: nextStatus,
        source_file_id: primary.id,
        source_ext: plan.source_ext,
        source_mime_type: plan.source_mime_type,
        lane_key: state.lane_key ?? null,
        generator_targets: plan.generator_targets,
        manifest: nextManifest,
        error_message: null,
        completed_at: nextStatus === "ready" || nextStatus === "degraded" ? new Date().toISOString() : null,
      })
      .eq("id", existing.id)
      .eq("project_id", project.id)
      .select("id, status, manifest")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    row = data as PreviewJobRow;
  } else {
    const { data, error } = await supabase
      .from("state_preview_jobs")
      .insert({
        state_id: state.id,
        project_id: project.id,
        source_file_id: primary.id,
        status: nextStatus,
        source_ext: plan.source_ext,
        source_mime_type: plan.source_mime_type,
        lane_key: state.lane_key ?? null,
        generator_targets: plan.generator_targets,
        manifest: nextManifest,
        error_message: null,
        completed_at: nextStatus === "ready" || nextStatus === "degraded" ? new Date().toISOString() : null,
      })
      .select("id, status, manifest")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    row = data as PreviewJobRow;
  }

  return NextResponse.json({
    ok: true,
    state_id: state.id,
    preview_job: row,
    processing:
      nextStatus === "processing"
        ? {
            needs_worker: true,
            preferred_targets: plan.generator_targets,
            format_class: plan.preview_class,
          }
        : null,
  });
}
