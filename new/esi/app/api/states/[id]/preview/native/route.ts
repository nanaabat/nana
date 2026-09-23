import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getCurrentUser } from "@/lib/auth/session";
import { getStateById } from "@/lib/db/states";
import { getProjectById } from "@/lib/db/projects";
import { createSupabaseServerClient } from "@/lib/db/server";
import { objectStore } from "@/lib/storage/object-store";

const STORAGE_BUCKET = "state-files";

function sanitizeFilename(name: string): string {
  return String(name || "preview")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

function truncate(v: unknown, n = 120): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  if (!t) return null;
  return t.slice(0, n);
}

export async function POST(
  request: Request,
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

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data" }, { status: 400 });
  }

  const previewFile = form.get("preview_file");
  if (!(previewFile instanceof File) || previewFile.size <= 0) {
    return NextResponse.json({ error: "preview_file is required" }, { status: 400 });
  }

  const viewMode = truncate(form.get("view_mode"), 40);
  const renderEngine = truncate(form.get("render_engine"), 80);
  const sourceSurface = truncate(form.get("source_surface"), 80);
  const cameraName = truncate(form.get("camera_name"), 80);

  const safeName = sanitizeFilename(previewFile.name || "native-preview.png");
  const pathKey = `${user.id}/${project.id}/${state.id}/preview-native-${Date.now()}-${safeName}`;
  const bytes = new Uint8Array(await previewFile.arrayBuffer());
  const sha = crypto.createHash("sha256").update(bytes).digest("hex");

  const supabase = await createSupabaseServerClient();
  const { error: uploadErr } = await objectStore(STORAGE_BUCKET).upload(pathKey, bytes, {
    contentType: previewFile.type || "application/octet-stream",
    upsert: true,
  });
  if (uploadErr) {
    return NextResponse.json({ error: `Preview upload failed: ${uploadErr.message}` }, { status: 500 });
  }

  const previewFileId = crypto.randomUUID();
  const { error: fileErr } = await supabase.from("state_files").insert({
    id: previewFileId,
    state_id: state.id,
    storage_path: pathKey,
    original_filename: previewFile.name || safeName,
    file_size_bytes: previewFile.size,
    sha256: sha,
    mime_type: previewFile.type || "application/octet-stream",
    artifact_role: "preview",
  });
  if (fileErr) {
    return NextResponse.json({ error: `Could not attach preview file: ${fileErr.message}` }, { status: 500 });
  }

  const { data: existing } = await supabase
    .from("state_preview_jobs")
    .select("id, manifest")
    .eq("state_id", state.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const mergedManifest = {
    ...((existing as { manifest?: Record<string, unknown> } | null)?.manifest || {}),
    native_capture: {
      captured_at: new Date().toISOString(),
      view_mode: viewMode,
      render_engine: renderEngine,
      source_surface: sourceSurface,
      camera_name: cameraName,
      storage_path: pathKey,
      mime_type: previewFile.type || "application/octet-stream",
      sha256: sha,
    },
  };

  if (existing?.id) {
    const { error: updErr } = await supabase
      .from("state_preview_jobs")
      .update({
        source_file_id: previewFileId,
        status: "ready",
        source_ext: safeName.includes(".") ? safeName.split(".").pop()?.toLowerCase() : null,
        source_mime_type: previewFile.type || null,
        generator_targets: ["desktop-native-capture", "server-worker"],
        manifest: mergedManifest,
        error_message: null,
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id)
      .eq("project_id", project.id);
    if (updErr) {
      return NextResponse.json({ error: `Preview job update failed: ${updErr.message}` }, { status: 500 });
    }
  } else {
    const { error: insErr } = await supabase.from("state_preview_jobs").insert({
      id: crypto.randomUUID(),
      state_id: state.id,
      project_id: project.id,
      source_file_id: previewFileId,
      status: "ready",
      source_ext: safeName.includes(".") ? safeName.split(".").pop()?.toLowerCase() : null,
      source_mime_type: previewFile.type || null,
      lane_key: state.lane_key ?? null,
      generator_targets: ["desktop-native-capture", "server-worker"],
      manifest: mergedManifest,
      error_message: null,
      completed_at: new Date().toISOString(),
    });
    if (insErr) {
      return NextResponse.json({ error: `Preview job insert failed: ${insErr.message}` }, { status: 500 });
    }
  }

  return NextResponse.json({
    ok: true,
    state_id: state.id,
    preview_file_id: previewFileId,
    view_mode: viewMode,
    render_engine: renderEngine,
  });
}
