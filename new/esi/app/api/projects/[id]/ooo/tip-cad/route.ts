import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canOpenPr, getProjectRole } from "@/lib/db/project-access";
import { hostModelIdFromRequest } from "@/lib/ooo/host-model-pref";
import { uploadTipCadCommit } from "@/lib/ooo/tip-cad-upload";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

type ParsedTip = {
  bytes: Uint8Array;
  filename: string;
  commitMessage: string;
  recordId: string | null;
};

async function parseTipBody(request: Request): Promise<ParsedTip | { error: string }> {
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return { error: "Invalid JSON body" };
    }
    const b64 = String(body.tip_base64 ?? body.file_base64 ?? "").trim();
    if (!b64) return { error: "tip_base64 required" };
    let bytes: Uint8Array;
    try {
      bytes = Uint8Array.from(Buffer.from(b64, "base64"));
    } catch {
      return { error: "tip_base64 invalid" };
    }
    if (!bytes.byteLength) return { error: "tip_base64 empty" };
    const filename = String(body.filename ?? body.original_filename ?? "tip.3dm").trim() || "tip.3dm";
    const commitMessage =
      String(body.commit_message ?? body.label ?? "").trim() || `Tip CAD ${filename}`;
    const recordId = String(body.record_id ?? body.client_event_id ?? "").trim() || null;
    return { bytes, filename, commitMessage, recordId };
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return { error: "Invalid multipart form data" };
  }
  const file = form.get("primary_file") ?? form.get("tip_file");
  if (!(file instanceof File) || file.size <= 0) {
    return { error: "primary_file required" };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const filename =
    String(form.get("filename") ?? form.get("primary_filename") ?? file.name ?? "tip.3dm").trim() ||
    "tip.3dm";
  const commitMessage =
    String(form.get("commit_message") ?? "").trim() || `Tip CAD ${filename}`;
  const recordId = String(form.get("record_id") ?? form.get("client_event_id") ?? "").trim() || null;
  return { bytes, filename, commitMessage, recordId };
}

/**
 * POST /api/projects/[id]/ooo/tip-cad
 * Rhino Seal / Save: exact host file for Chronicle Download (original .3dm name).
 */
export async function POST(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: projectId } = await context.params;
  if (!projectId?.trim()) {
    return NextResponse.json({ error: "Project id required" }, { status: 400 });
  }

  const role = await getProjectRole(projectId, user.id);
  if (!canOpenPr(role)) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const parsed = await parseTipBody(request);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const result = await uploadTipCadCommit({
      user,
      projectId,
      bytes: parsed.bytes,
      filename: parsed.filename,
      commitMessage: parsed.commitMessage,
      recordId: parsed.recordId,
      hostModelId: hostModelIdFromRequest(request),
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Tip CAD upload failed" },
      { status: 503 },
    );
  }
}
