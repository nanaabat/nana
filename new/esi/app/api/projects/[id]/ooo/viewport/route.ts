import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canOpenPr, getProjectRole } from "@/lib/db/project-access";
import { normalizeDisplayMeshRef, type DisplayMeshRef } from "@/lib/chronicle/display-mesh-cas";
import { attachOooViewportCapture } from "@/lib/db/ooo-viewport-capture";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

type ParsedViewport = {
  clientEventId: string;
  label: string | null;
  bytes: Uint8Array;
  role: "witness" | "studio" | null;
  meshBytes: Uint8Array | null;
  meshRefs: DisplayMeshRef[];
};

function parseMeshBytes(raw: unknown): Uint8Array | null {
  const b64 = String(raw ?? "").trim();
  if (!b64) return null;
  try {
    const bytes = Uint8Array.from(Buffer.from(b64, "base64"));
    if (bytes.length < 16 || bytes.length > 2_000_000) return null;
    if (bytes[0] !== 0x4f || bytes[1] !== 0x4f || bytes[2] !== 0x4f || bytes[3] !== 0x4d) return null;
    return bytes;
  } catch {
    return null;
  }
}

function parseMeshRefs(raw: unknown): DisplayMeshRef[] {
  if (!Array.isArray(raw)) return [];
  const out: DisplayMeshRef[] = [];
  for (const item of raw.slice(0, 64)) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const ref = normalizeDisplayMeshRef(rec.hash, rec.matrix, parseMeshBytes(rec.mesh_base64));
    if (ref) out.push(ref);
  }
  return out;
}

function parseViewportRole(raw: unknown): "witness" | "studio" | null {
  const role = String(raw ?? "").trim().toLowerCase();
  if (role === "studio") return "studio";
  if (role === "witness") return "witness";
  return null;
}

async function parseViewportBody(request: Request): Promise<ParsedViewport | { error: string }> {
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return { error: "Invalid JSON body" };
    }
    const clientEventId = String(body.client_event_id ?? "").trim();
    if (!clientEventId) return { error: "client_event_id required" };
    const b64 = String(body.preview_base64 ?? body.png_base64 ?? "").trim();
    if (!b64) return { error: "preview_base64 required" };
    try {
      const bytes = Uint8Array.from(Buffer.from(b64, "base64"));
      if (bytes.length <= 0) return { error: "preview_base64 empty" };
      const label = String(body.label ?? "").trim() || null;
      return {
        clientEventId,
        label,
        bytes,
        role: parseViewportRole(body.role),
        meshBytes: parseMeshBytes(body.mesh_base64),
        meshRefs: parseMeshRefs(body.mesh_refs),
      };
    } catch {
      return { error: "preview_base64 invalid" };
    }
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return { error: "Invalid multipart form data" };
  }

  const clientEventId = String(form.get("client_event_id") ?? "").trim();
  if (!clientEventId) return { error: "client_event_id required" };

  const previewFile = form.get("preview_file");
  if (!(previewFile instanceof File) || previewFile.size <= 0) {
    return { error: "preview_file required" };
  }

  const label = String(form.get("label") ?? "").trim() || null;
  const bytes = new Uint8Array(await previewFile.arrayBuffer());
  return {
    clientEventId,
    label,
    bytes,
    role: parseViewportRole(form.get("role")),
    meshBytes: parseMeshBytes(form.get("mesh_base64")),
    meshRefs: [],
  };
}

/** Rhino viewport PNG lightweight visual for time machine spindle. */
export async function POST(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: projectId } = await context.params;
  let role;
  try {
    role = await getProjectRole(projectId, user.id);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not resolve vault access" },
      { status: 500 },
    );
  }
  if (!canOpenPr(role)) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const parsed = await parseViewportBody(request);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const result = await attachOooViewportCapture({
      projectId,
      userId: user.id,
      clientEventId: parsed.clientEventId,
      pngBytes: parsed.bytes,
      label: parsed.label,
      role: parsed.role,
      meshBytes: parsed.meshBytes,
      meshRefs: parsed.meshRefs,
    });
    return NextResponse.json({
      ok: true,
      client_event_id: parsed.clientEventId,
      storage_path: result.storagePath,
      preview_url: result.previewUrl,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Viewport capture failed" },
      { status: 503 },
    );
  }
}
