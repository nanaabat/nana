import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getVaultLinkByProjectId } from "@/lib/db/ooo-vault-links";
import { canOpenPr, canReadProject, getProjectRole } from "@/lib/db/project-access";
import { hostModelIdFromRequest } from "@/lib/ooo/host-model-pref";
import { resolveVaultBindForProject } from "@/lib/ooo/resolve-vault-bind";
import { inspectTipCadReadiness } from "@/lib/ooo/tip-cad-pointer";
import { uploadTipCadCommit } from "@/lib/ooo/tip-cad-upload";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

type ParsedTip = {
  bytes: Uint8Array | null;
  casSha256: string | null;
  byteSize: number | null;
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
    const filename =
      String(body.filename ?? body.original_filename ?? "tip.3dm").trim() || "tip.3dm";
    const commitMessage =
      String(body.commit_message ?? body.label ?? "").trim() || `Tip CAD ${filename}`;
    const recordId = String(body.record_id ?? body.client_event_id ?? "").trim() || null;
    const casSha256 = String(body.sha256 ?? body.blob_hash ?? body.cas_sha256 ?? "")
      .trim()
      .toLowerCase();
    const byteSizeRaw = Number(body.byte_size ?? body.byteSize ?? 0);
    const b64 = String(body.tip_base64 ?? body.file_base64 ?? "").trim();

    // Preferred: CAS already uploaded; commit by hash (no Vercel body limit).
    if (/^[a-f0-9]{64}$/.test(casSha256) && Number.isFinite(byteSizeRaw) && byteSizeRaw > 0) {
      return {
        bytes: null,
        casSha256,
        byteSize: byteSizeRaw,
        filename,
        commitMessage,
        recordId,
      };
    }

    if (!b64) return { error: "sha256+byte_size or tip_base64 required" };
    let bytes: Uint8Array;
    try {
      bytes = Uint8Array.from(Buffer.from(b64, "base64"));
    } catch {
      return { error: "tip_base64 invalid" };
    }
    if (!bytes.byteLength) return { error: "tip_base64 empty" };
    return {
      bytes,
      casSha256: null,
      byteSize: bytes.byteLength,
      filename,
      commitMessage,
      recordId,
    };
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return { error: "Invalid multipart form data" };
  }

  const casSha256 = String(form.get("sha256") ?? form.get("blob_hash") ?? "")
    .trim()
    .toLowerCase();
  const byteSizeRaw = Number(form.get("byte_size") ?? 0);
  const filename =
    String(form.get("filename") ?? form.get("primary_filename") ?? "tip.3dm").trim() || "tip.3dm";
  const commitMessage =
    String(form.get("commit_message") ?? "").trim() || `Tip CAD ${filename}`;
  const recordId = String(form.get("record_id") ?? form.get("client_event_id") ?? "").trim() || null;

  if (/^[a-f0-9]{64}$/.test(casSha256) && Number.isFinite(byteSizeRaw) && byteSizeRaw > 0) {
    return {
      bytes: null,
      casSha256,
      byteSize: byteSizeRaw,
      filename,
      commitMessage,
      recordId,
    };
  }

  const file = form.get("primary_file") ?? form.get("tip_file");
  if (!(file instanceof File) || file.size <= 0) {
    return { error: "primary_file or sha256+byte_size required" };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const name =
    String(form.get("filename") ?? form.get("primary_filename") ?? file.name ?? "tip.3dm").trim() ||
    "tip.3dm";
  return {
    bytes,
    casSha256: null,
    byteSize: bytes.byteLength,
    filename: name,
    commitMessage: String(form.get("commit_message") ?? "").trim() || `Tip CAD ${name}`,
    recordId,
  };
}

/**
 * GET /api/projects/[id]/ooo/tip-cad
 * Tip readiness for Rhino verify + Admin / Chronicle diagnostics.
 */
export async function GET(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: projectId } = await context.params;
  if (!projectId?.trim()) {
    return NextResponse.json({ error: "Project id required" }, { status: 400 });
  }

  const role = await getProjectRole(projectId, user.id);
  if (!canReadProject(role)) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const [readiness, link, vaultBind] = await Promise.all([
    inspectTipCadReadiness(projectId),
    getVaultLinkByProjectId(projectId).catch(() => null),
    resolveVaultBindForProject(projectId, {
      userId: user.id,
      email: user.email,
    }).catch(() => null),
  ]);
  const oooVaultId =
    vaultBind?.vault_id?.trim() ||
    link?.vault_id?.trim() ||
    readiness.ooo_vault_id ||
    null;
  return NextResponse.json({
    ok: true,
    ...readiness,
    ooo_vault_id: oooVaultId,
    vault_bind: vaultBind,
    vaultBind,
    // Snake + camel for Rhino / Desk clients.
    tipReady: readiness.tip_ready,
    tipStateId: readiness.tip_state_id,
    tipFilename: readiness.tip_filename,
    tipSha256: readiness.tip_sha256,
    tipByteSize: readiness.tip_byte_size,
    tipUpdatedAt: readiness.tip_updated_at,
    projectId: readiness.project_id,
    oooVaultId,
    vaultId: oooVaultId,
  });
}

/**
 * POST /api/projects/[id]/ooo/tip-cad
 * Rhino Seal / Save: exact host file for Chronicle Download (original .3dm name).
 * Large sheets: upload via /api/cas/presign + /api/cas/complete, then JSON { sha256, byte_size }.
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
      casSha256: parsed.casSha256,
      byteSize: parsed.byteSize,
      filename: parsed.filename,
      commitMessage: parsed.commitMessage,
      recordId: parsed.recordId,
      hostModelId: hostModelIdFromRequest(request),
    });
    return NextResponse.json({
      ok: true,
      stateId: result.stateId,
      state_id: result.stateId,
      projectId: result.projectId,
      project_id: result.projectId,
      filename: result.filename,
      byteSize: result.byteSize,
      byte_size: result.byteSize,
      sha256: result.sha256,
      linked: result.linked,
      reused: result.reused,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Tip CAD upload failed" },
      { status: 503 },
    );
  }
}
