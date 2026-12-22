import { NextResponse } from "next/server";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSyncSafe } from "@/lib/preview/spawn-sync";
import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";
import { getStateById } from "@/lib/db/states";
import { getProjectById } from "@/lib/db/projects";
import { buildPreviewPlan } from "@/lib/ooo/preview-planner";
import type { PreviewJobStatus } from "@/types/state";
import { objectStore } from "@/lib/storage/object-store";

type JobRow = {
  id: string;
  state_id: string;
  project_id: string;
  source_file_id: string | null;
  status: PreviewJobStatus;
  manifest: Record<string, unknown> | null;
  source_ext: string | null;
  source_mime_type: string | null;
};

const STORAGE_BUCKET = "state-files";
const PREVIEW_W = 1600;
const PREVIEW_H = 900;
/** Cap artifact size before ImageMagick / Blender to limit DoS and parser surface. */
const MAX_PREVIEW_SOURCE_BYTES = 40 * 1024 * 1024;

function escapeSvgText(input: string): string {
  return String(input || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildStubPreviewSvg(input: {
  projectTitle: string;
  filename: string;
  ext: string;
  lane: string;
  stateId: string;
}): string {
  const projectTitle = escapeSvgText(input.projectTitle || "Vault");
  const filename = escapeSvgText(input.filename || "artifact");
  const ext = escapeSvgText((input.ext || "file").toUpperCase());
  const lane = escapeSvgText(input.lane || "other");
  const sid = escapeSvgText(input.stateId.slice(0, 8));
  const ts = new Date().toISOString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#10151d"/>
      <stop offset="100%" stop-color="#1b2431"/>
    </linearGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#bg)"/>
  <rect x="70" y="70" width="1460" height="760" rx="18" fill="#0f1724" stroke="#334155" stroke-width="2"/>
  <text x="110" y="150" fill="#93c5fd" font-family="Inter,Segoe UI,Arial" font-size="30" font-weight="700">OOO Preview Stub</text>
  <text x="110" y="198" fill="#cbd5e1" font-family="Inter,Segoe UI,Arial" font-size="22">${projectTitle}</text>
  <text x="110" y="250" fill="#e2e8f0" font-family="JetBrains Mono,Consolas,monospace" font-size="24">${filename}</text>
  <text x="110" y="300" fill="#94a3b8" font-family="JetBrains Mono,Consolas,monospace" font-size="20">format: ${ext} · lane: ${lane} · state: ${sid}</text>
  <text x="110" y="352" fill="#64748b" font-family="JetBrains Mono,Consolas,monospace" font-size="18">generated: ${escapeSvgText(ts)}</text>
  <text x="110" y="430" fill="#cbd5e1" font-family="Inter,Segoe UI,Arial" font-size="20">Deterministic adapter placeholder (Phase 1 runner).</text>
  <text x="110" y="466" fill="#94a3b8" font-family="Inter,Segoe UI,Arial" font-size="18">Use this for timeline/compare readiness while native renderer adapters are added.</text>
</svg>`;
}

function runCommand(exe: string, args: string[], cwd?: string): { ok: boolean; error?: string } {
  try {
    const r = spawnSyncSafe(exe, args, {
      cwd,
      encoding: "utf8",
      windowsHide: true,
      timeout: 120000,
      maxBuffer: 10 * 1024 * 1024,
    });
    if (r.status === 0) return { ok: true };
    return { ok: false, error: String(r.stderr || r.stdout || `${exe} failed`) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

function ensureDir(p: string): void {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function tryRenderPdfWithImagemagick(inputPath: string, outputPath: string): { ok: boolean; error?: string } {
  const magick = runCommand("magick", [
    "convert",
    `${inputPath}[0]`,
    "-thumbnail",
    `${PREVIEW_W}x${PREVIEW_H}>`,
    "-background",
    "#0f1724",
    "-gravity",
    "center",
    "-extent",
    `${PREVIEW_W}x${PREVIEW_H}`,
    outputPath,
  ]);
  if (magick.ok && fs.existsSync(outputPath)) return { ok: true };
  const gm = runCommand("gm", [
    "convert",
    `${inputPath}[0]`,
    "-thumbnail",
    `${PREVIEW_W}x${PREVIEW_H}>`,
    "-background",
    "#0f1724",
    "-gravity",
    "center",
    "-extent",
    `${PREVIEW_W}x${PREVIEW_H}`,
    outputPath,
  ]);
  if (gm.ok && fs.existsSync(outputPath)) return { ok: true };
  return { ok: false, error: magick.error || gm.error || "No PDF rasterizer available" };
}

function tryRenderMeshWithBlender(inputPath: string, outputPath: string): { ok: boolean; error?: string } {
  const pyPath = path.join(path.dirname(outputPath), "render_preview.py");
  const safeInput = inputPath.replace(/\\/g, "\\\\");
  const safeOutput = outputPath.replace(/\\/g, "\\\\");
  const script = `
import bpy, mathutils
bpy.ops.wm.read_factory_settings(use_empty=True)
src = r"${safeInput}"
out = r"${safeOutput}"
if src.lower().endswith(".obj"):
    bpy.ops.wm.obj_import(filepath=src)
elif src.lower().endswith(".fbx"):
    bpy.ops.import_scene.fbx(filepath=src)
else:
    raise RuntimeError("unsupported mesh format")
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
if not objs:
    raise RuntimeError("no mesh objects")
for o in objs:
    o.select_set(True)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
bb = [mathutils.Vector(v) for o in objs for v in o.bound_box]
mins = mathutils.Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb)))
maxs = mathutils.Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
center = (mins + maxs) * 0.5
size = max((maxs - mins).length, 0.001)
cam_data = bpy.data.cameras.new("PreviewCam")
cam = bpy.data.objects.new("PreviewCam", cam_data)
bpy.context.scene.collection.objects.link(cam)
cam.location = center + mathutils.Vector((size*1.2, -size*1.2, size*0.9))
cam.rotation_euler = (1.05, 0.0, 0.78)
bpy.context.scene.camera = cam
light_data = bpy.data.lights.new(name="Key", type='SUN')
light = bpy.data.objects.new(name="Key", object_data=light_data)
bpy.context.scene.collection.objects.link(light)
light.location = center + mathutils.Vector((size, -size, size*2))
bpy.context.scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in bpy.context.scene.render.bl_rna.properties['engine'].enum_items.keys() else 'BLENDER_EEVEE'
bpy.context.scene.render.resolution_x = ${PREVIEW_W}
bpy.context.scene.render.resolution_y = ${PREVIEW_H}
bpy.context.scene.render.filepath = out
bpy.context.scene.render.film_transparent = False
bpy.ops.render.render(write_still=True)
`;
  fs.writeFileSync(pyPath, script, "utf8");
  const blenderPath = process.env.BLENDER_PATH && process.env.BLENDER_PATH.trim() ? process.env.BLENDER_PATH.trim() : "blender";
  const r = runCommand(blenderPath, ["-b", "-P", pyPath], path.dirname(outputPath));
  try {
    fs.unlinkSync(pyPath);
  } catch {
    /* ignore */
  }
  if (r.ok && fs.existsSync(outputPath)) return { ok: true };
  return { ok: false, error: r.error || "Blender render failed" };
}

function tryRenderMeshViewSetWithBlender(
  inputPath: string,
  outputDir: string
): {
  ok: boolean;
  error?: string;
  views?: Array<{ id: string; path: string }>;
  turntableFramesDir?: string;
} {
  const pyPath = path.join(outputDir, "render_viewset.py");
  const safeInput = inputPath.replace(/\\/g, "\\\\");
  const safeOutputDir = outputDir.replace(/\\/g, "\\\\");
  const script = `
import bpy, mathutils, math, os
bpy.ops.wm.read_factory_settings(use_empty=True)
src = r"${safeInput}"
out_dir = r"${safeOutputDir}"
if src.lower().endswith(".obj"):
    bpy.ops.wm.obj_import(filepath=src)
elif src.lower().endswith(".fbx"):
    bpy.ops.import_scene.fbx(filepath=src)
else:
    raise RuntimeError("unsupported mesh format")
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
if not objs:
    raise RuntimeError("no mesh objects")
for o in objs:
    o.select_set(True)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

bb_world = []
for o in objs:
    for v in o.bound_box:
        bb_world.append(o.matrix_world @ mathutils.Vector(v))
mins = mathutils.Vector((min(v.x for v in bb_world), min(v.y for v in bb_world), min(v.z for v in bb_world)))
maxs = mathutils.Vector((max(v.x for v in bb_world), max(v.y for v in bb_world), max(v.z for v in bb_world)))
center = (mins + maxs) * 0.5
size = max((maxs - mins).length, 0.001)
dist = size * 1.35

cam_data = bpy.data.cameras.new("PreviewCam")
cam = bpy.data.objects.new("PreviewCam", cam_data)
bpy.context.scene.collection.objects.link(cam)
bpy.context.scene.camera = cam

light_data = bpy.data.lights.new(name="Key", type='SUN')
light = bpy.data.objects.new(name="Key", object_data=light_data)
bpy.context.scene.collection.objects.link(light)
light.location = center + mathutils.Vector((size, -size, size*2))

bpy.context.scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in bpy.context.scene.render.bl_rna.properties['engine'].enum_items.keys() else 'BLENDER_EEVEE'
bpy.context.scene.render.resolution_x = ${PREVIEW_W}
bpy.context.scene.render.resolution_y = ${PREVIEW_H}
bpy.context.scene.render.film_transparent = False

def look_at(obj, target):
    direction = target - obj.location
    quat = direction.to_track_quat('-Z', 'Y')
    obj.rotation_euler = quat.to_euler()

views = [
    ("iso", mathutils.Vector(( dist, -dist,  dist))),
    ("front", mathutils.Vector((0, -dist*1.2, 0))),
    ("side", mathutils.Vector((dist*1.2, 0, 0))),
    ("top", mathutils.Vector((0, 0, dist*1.3))),
]
for name, off in views:
    cam.location = center + off
    look_at(cam, center)
    out = os.path.join(out_dir, f"view-{name}.png")
    bpy.context.scene.render.filepath = out
    bpy.ops.render.render(write_still=True)

turn_dir = os.path.join(out_dir, "turntable")
os.makedirs(turn_dir, exist_ok=True)
steps = 18
for i in range(steps):
    a = (2*math.pi) * (i / steps)
    cam.location = center + mathutils.Vector((math.sin(a)*dist, math.cos(a)*dist, dist*0.65))
    look_at(cam, center)
    out = os.path.join(turn_dir, f"tt-{i:03d}.png")
    bpy.context.scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
`;
  fs.writeFileSync(pyPath, script, "utf8");
  const blenderPath = process.env.BLENDER_PATH && process.env.BLENDER_PATH.trim() ? process.env.BLENDER_PATH.trim() : "blender";
  const r = runCommand(blenderPath, ["-b", "-P", pyPath], outputDir);
  try {
    fs.unlinkSync(pyPath);
  } catch {
    /* ignore */
  }
  if (!r.ok) return { ok: false, error: r.error || "Blender viewset render failed" };
  const views = ["iso", "front", "side", "top"]
    .map((id) => ({ id, path: path.join(outputDir, `view-${id}.png`) }))
    .filter((v) => fs.existsSync(v.path));
  const turntableFramesDir = path.join(outputDir, "turntable");
  if (!views.length) return { ok: false, error: "Blender completed but no view outputs found" };
  return {
    ok: true,
    views,
    turntableFramesDir: fs.existsSync(turntableFramesDir) ? turntableFramesDir : undefined,
  };
}

function tryBuildTurntableAnimation(framesDir: string, outputPath: string): { ok: boolean; error?: string } {
  const frames = fs
    .readdirSync(framesDir)
    .filter((n) => n.toLowerCase().endsWith(".png"))
    .sort((a, b) => a.localeCompare(b))
    .map((n) => path.join(framesDir, n));
  if (frames.length < 3) return { ok: false, error: "Not enough turntable frames" };
  const magickArgs = ["convert", "-delay", "6", "-loop", "0", ...frames, outputPath];
  const magick = runCommand("magick", magickArgs, framesDir);
  if (magick.ok && fs.existsSync(outputPath)) return { ok: true };
  const gmArgs = ["convert", "-delay", "6", "-loop", "0", ...frames, outputPath];
  const gm = runCommand("gm", gmArgs, framesDir);
  if (gm.ok && fs.existsSync(outputPath)) return { ok: true };
  return { ok: false, error: magick.error || gm.error || "No animation encoder found" };
}

async function tryGenerateRenderedPreviewPng(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  input: { storagePath: string; ext: string; stateId: string }
): Promise<
  | {
      ok: true;
      note: string;
      primary: { bytes: Uint8Array; mime: string; fileName: string };
      views: Array<{ id: string; bytes: Uint8Array; mime: string; fileName: string }>;
      animation?: { bytes: Uint8Array; mime: string; fileName: string } | null;
    }
  | { ok: false; error: string }
> {
  const dl = await objectStore(STORAGE_BUCKET).download(input.storagePath);
  if (dl.error || !dl.data) {
    return { ok: false, error: dl.error?.message || "Could not download source artifact for preview generation." };
  }
  const srcBytes = new Uint8Array(await dl.data.arrayBuffer());
  if (srcBytes.byteLength > MAX_PREVIEW_SOURCE_BYTES) {
    return {
      ok: false,
      error: `Source artifact exceeds ${MAX_PREVIEW_SOURCE_BYTES / (1024 * 1024)}MB preview limit.`,
    };
  }
  const workDir = path.join(os.tmpdir(), `ooo-preview-${input.stateId}-${Date.now()}`);
  ensureDir(workDir);
  const safeExt = ["pdf", "obj", "fbx"].includes(input.ext) ? input.ext : "bin";
  const inputPath = path.join(workDir, `source.${safeExt}`);
  const outputPath = path.join(workDir, "preview.png");
  fs.writeFileSync(inputPath, srcBytes);
  let rendered: { ok: boolean; error?: string };
  let viewSet: Array<{ id: string; path: string }> = [];
  let animationPath: string | null = null;
  if (input.ext === "pdf") {
    rendered = tryRenderPdfWithImagemagick(inputPath, outputPath);
  } else if (input.ext === "obj" || input.ext === "fbx") {
    const viewRes = tryRenderMeshViewSetWithBlender(inputPath, workDir);
    if (viewRes.ok && viewRes.views?.length) {
      viewSet = viewRes.views;
      if (fs.existsSync(viewSet[0].path)) {
        fs.copyFileSync(viewSet[0].path, outputPath);
      }
      if (viewRes.turntableFramesDir && fs.existsSync(viewRes.turntableFramesDir)) {
        const animOut = path.join(workDir, "turntable.gif");
        const anim = tryBuildTurntableAnimation(viewRes.turntableFramesDir, animOut);
        if (anim.ok && fs.existsSync(animOut)) animationPath = animOut;
      }
      rendered = { ok: true };
    } else {
      rendered = { ok: false, error: viewRes.error || "Mesh view set render failed" };
    }
  } else {
    rendered = { ok: false, error: "Format adapter not implemented" };
  }
  try {
    if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
  } catch {
    /* ignore */
  }
  if (!rendered.ok || !fs.existsSync(outputPath)) {
    try {
      if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
      if (fs.existsSync(workDir)) fs.rmdirSync(workDir);
    } catch {
      /* ignore */
    }
    return { ok: false, error: rendered.error || "Preview render failed" };
  }
  const outBytes = fs.readFileSync(outputPath);
  const views = viewSet.length
    ? viewSet
        .filter((v) => fs.existsSync(v.path))
        .map((v) => ({
          id: v.id,
          bytes: new Uint8Array(fs.readFileSync(v.path)),
          mime: "image/png",
          fileName: `${v.id}.png`,
        }))
    : [
        {
          id: input.ext === "pdf" ? "sheet-fit" : "default",
          bytes: new Uint8Array(outBytes),
          mime: "image/png",
          fileName: `${input.ext || "file"}-preview.png`,
        },
      ];
  const animation =
    animationPath && fs.existsSync(animationPath)
      ? {
          bytes: new Uint8Array(fs.readFileSync(animationPath)),
          mime: "image/gif",
          fileName: `${input.ext || "model"}-turntable.gif`,
        }
      : null;
  try {
    const rm = (p: string) => {
      try {
        if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
      } catch {
        /* ignore */
      }
    };
    rm(workDir);
  } catch {
    /* ignore */
  }
  return {
    ok: true,
    note: `Rendered via ${input.ext === "pdf" ? "ImageMagick/GraphicsMagick" : "Blender"} adapter.`,
    primary: {
      bytes: new Uint8Array(outBytes),
      mime: "image/png",
      fileName: `${input.ext || "file"}-primary.png`,
    },
    views,
    animation,
  };
}

export async function POST(request: Request) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { limit?: number } | null;
  const limitRaw = Number(body?.limit ?? 8);
  const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(40, Math.floor(limitRaw))) : 8;

  const supabase = await createSupabaseServerClient();
  const { data: projects, error: projectsErr } = await supabase
    .from("projects")
    .select("id")
    .eq("owner_id", user.id)
    .limit(1000);
  if (projectsErr) return NextResponse.json({ error: projectsErr.message }, { status: 500 });
  const projectIds = (projects ?? []).map((p) => String((p as { id: string }).id)).filter(Boolean);
  if (!projectIds.length) return NextResponse.json({ ok: true, processed: 0, jobs: [] });

  const { data: jobs, error: jobsErr } = await supabase
    .from("state_preview_jobs")
    .select("id, state_id, project_id, source_file_id, status, manifest, source_ext, source_mime_type")
    .in("project_id", projectIds)
    .in("status", ["pending", "processing"])
    .order("created_at", { ascending: true })
    .limit(limit);
  if (jobsErr) return NextResponse.json({ error: jobsErr.message }, { status: 500 });

  const out: Array<{ id: string; state_id: string; status: PreviewJobStatus; note: string }> = [];
  for (const row of (jobs ?? []) as JobRow[]) {
    const state = await getStateById(row.state_id);
    if (!state) continue;
    const project = await getProjectById(state.project_id, user.id);
    if (!project) continue;
    const primary =
      (state.files || []).find((f) => f.artifact_role === "primary") || (state.files || [])[0] || null;
    if (!primary) continue;
    const sourceStoragePath = String(primary.resolved_storage_path || primary.storage_path || "").trim();
    if (!sourceStoragePath) continue;

    const plan = buildPreviewPlan({
      filename: primary.original_filename,
      mimeType: primary.mime_type,
      laneKey: state.lane_key ?? null,
      sourceHash: primary.sha256,
    });

    const isInline = plan.generator_targets.includes("desktop-inline");
    const adapterReady = plan.source_ext === "obj" || plan.source_ext === "fbx" || plan.source_ext === "pdf";
    let nextStatus: PreviewJobStatus = isInline
      ? "ready"
      : adapterReady
        ? "processing"
        : plan.status === "degraded"
          ? "degraded"
          : "processing";
    let note = isInline
      ? "Inline preview available from source artifact."
      : adapterReady
        ? `Worker adapter target selected for ${plan.source_ext}.`
        : "Preview format not yet supported by deterministic worker adapter.";

    const hasUserPreview = (state.files || []).some((f) => f.artifact_role === "preview");
    let generatedStoragePath: string | null = null;
    if (!isInline && adapterReady) {
      if (!hasUserPreview) {
        const rendered = await tryGenerateRenderedPreviewPng(supabase, {
          storagePath: sourceStoragePath,
          ext: plan.source_ext || "",
          stateId: state.id,
        });
        const useStub = !rendered.ok;
        const bytes = useStub
          ? new TextEncoder().encode(
              buildStubPreviewSvg({
                projectTitle: project.title,
                filename: primary.original_filename,
                ext: plan.source_ext || "file",
                lane: state.lane_key || "other",
                stateId: state.id,
              })
            )
          : rendered.primary.bytes;
        generatedStoragePath = `${user.id}/${project.id}/${state.id}/preview-auto-${plan.source_ext || "file"}.${
          useStub ? "svg" : "png"
        }`;
        const mimeType = useStub ? "image/svg+xml" : "image/png";
        const { error: uploadErr } = await objectStore(STORAGE_BUCKET).upload(generatedStoragePath, bytes, {
          contentType: mimeType,
          upsert: true,
        });
        if (!uploadErr) {
          const sha = crypto.createHash("sha256").update(bytes).digest("hex");
          await supabase.from("state_files").insert({
            id: crypto.randomUUID(),
            state_id: state.id,
            storage_path: generatedStoragePath,
            original_filename: `preview-auto-${plan.source_ext || "file"}.${useStub ? "svg" : "png"}`,
            file_size_bytes: bytes.byteLength,
            sha256: sha,
            mime_type: mimeType,
            artifact_role: "preview",
          });
          if (!useStub && rendered.ok) {
            const extraPreviewRows = rendered.views
              .filter((v) => v.id !== "default" && v.id !== "sheet-fit")
              .map((v) => {
                const p = `${user.id}/${project.id}/${state.id}/preview-view-${v.id}.png`;
                return { viewId: v.id, storagePath: p, bytes: v.bytes, mime: v.mime };
              });
            for (const v of extraPreviewRows) {
              const up = await objectStore(STORAGE_BUCKET).upload(v.storagePath, v.bytes, {
                contentType: v.mime,
                upsert: true,
              });
              if (up.error) continue;
              const vsha = crypto.createHash("sha256").update(v.bytes).digest("hex");
              await supabase.from("state_files").insert({
                id: crypto.randomUUID(),
                state_id: state.id,
                storage_path: v.storagePath,
                original_filename: `preview-view-${v.viewId}.png`,
                file_size_bytes: v.bytes.byteLength,
                sha256: vsha,
                mime_type: v.mime,
                artifact_role: "preview",
              });
            }
            if (rendered.animation?.bytes) {
              const animPath = `${user.id}/${project.id}/${state.id}/preview-turntable.gif`;
              const upAnim = await objectStore(STORAGE_BUCKET).upload(animPath, rendered.animation.bytes, {
                contentType: rendered.animation.mime,
                upsert: true,
              });
              if (!upAnim.error) {
                const asha = crypto.createHash("sha256").update(rendered.animation.bytes).digest("hex");
                await supabase.from("state_files").insert({
                  id: crypto.randomUUID(),
                  state_id: state.id,
                  storage_path: animPath,
                  original_filename: rendered.animation.fileName,
                  file_size_bytes: rendered.animation.bytes.byteLength,
                  sha256: asha,
                  mime_type: rendered.animation.mime,
                  artifact_role: "preview",
                });
              }
            }
          }
          nextStatus = "ready";
          note = useStub
            ? `Generated worker stub preview for ${plan.source_ext}.`
            : rendered.ok
              ? rendered.note
              : `Generated worker preview for ${plan.source_ext}.`;
        } else {
          nextStatus = "processing";
          note = `Adapter queued but preview upload failed (${uploadErr.message}).`;
        }
      } else {
        nextStatus = "ready";
        note = "Existing preview artifact already attached to state.";
      }
    }

    const mergedManifest = {
      ...(row.manifest && typeof row.manifest === "object" ? row.manifest : {}),
      ...plan.manifest,
      source_file_id: primary.id,
      source_storage_path: sourceStoragePath,
      source_state_file_storage_path: primary.storage_path,
      source_original_filename: primary.original_filename,
      source_mime_type: primary.mime_type,
      source_sha256: primary.sha256,
      inline_preview_url: isInline ? primary.signed_url ?? null : null,
      generated_preview_storage_path: generatedStoragePath,
      views:
        !isInline && adapterReady && !hasUserPreview
          ? [
              ...(plan.source_ext === "obj" || plan.source_ext === "fbx"
                ? ["iso", "front", "side", "top"]
                : ["sheet-fit"]),
            ]
          : ((row.manifest as Record<string, unknown> | null)?.views ?? []),
      animation:
        !isInline && adapterReady && (plan.source_ext === "obj" || plan.source_ext === "fbx")
          ? { type: "turntable", format: "gif", status: "best-effort" }
          : null,
      worker_note: note,
      worker_targets: plan.generator_targets,
    };

    const { error: updErr } = await supabase
      .from("state_preview_jobs")
      .update({
        status: nextStatus,
        source_file_id: primary.id,
        source_ext: plan.source_ext,
        source_mime_type: plan.source_mime_type,
        lane_key: state.lane_key ?? null,
        generator_targets: plan.generator_targets,
        manifest: mergedManifest,
        error_message: nextStatus === "degraded" ? note : null,
        completed_at: nextStatus === "ready" || nextStatus === "degraded" ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.id)
      .eq("project_id", row.project_id);
    if (updErr) continue;
    out.push({ id: row.id, state_id: row.state_id, status: nextStatus, note });
  }

  return NextResponse.json({ ok: true, processed: out.length, jobs: out });
}
