import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectRole } from "@/lib/db/project-access";
import {
  completeManualVaultViewcard,
  presignManualVaultViewcard,
  softVaultFaceStorageError,
  uploadManualVaultViewcard,
  VAULT_FACE_DIRECT_MAX_BYTES,
  validateVaultFaceFile,
} from "@/lib/chronicle/vault-viewcard-manual";
import { ii1MediaS3Configured } from "@/lib/media/ii1-s3-media";

export const runtime = "nodejs";
export const maxDuration = 60;

type RouteContext = { params: Promise<{ id: string }> };

/**
 * Owner sets vault viewcard face (still or short video).
 * - multipart: still_file / face_file / file (small images or tiny clips)
 * - JSON mode=presign: signed S3 PUT for larger faces
 * - JSON mode=complete: pin after client PUT
 */
export async function POST(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: projectId } = await context.params;
  if (!projectId?.trim()) {
    return NextResponse.json({ error: "Project id required" }, { status: 400 });
  }

  let role;
  try {
    role = await getProjectRole(projectId, user.id);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not resolve vault access" },
      { status: 500 },
    );
  }
  if (role !== "owner") {
    return NextResponse.json({ error: "Only the owner can set the vault face" }, { status: 403 });
  }

  if (!ii1MediaS3Configured()) {
    return NextResponse.json(
      { error: "Vault face storage is not available right now." },
      { status: 503 },
    );
  }

  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    let body: {
      mode?: string;
      content_type?: string;
      byte_size?: number;
      filename?: string;
      object_key?: string;
    };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const mode = String(body.mode || "").trim();
    try {
      if (mode === "presign") {
        const result = await presignManualVaultViewcard({
          projectId,
          contentType: String(body.content_type || ""),
          byteSize: Number(body.byte_size || 0),
          filename: String(body.filename || ""),
        });
        return NextResponse.json({
          ok: true,
          mode: "presign",
          signedUrl: result.signedUrl,
          object_key: result.objectKey,
          content_type: result.mime,
          cover_media_kind: result.kind,
        });
      }
      if (mode === "complete") {
        const result = await completeManualVaultViewcard({
          projectId,
          objectKey: String(body.object_key || ""),
          contentType: String(body.content_type || ""),
        });
        return NextResponse.json({
          ok: true,
          cover_preview_url: result.previewUrl,
          cover_record_id: "manual",
          cover_media_kind: result.kind,
          cover_mime: result.mime,
        });
      }
      return NextResponse.json({ error: "mode must be presign or complete" }, { status: 400 });
    } catch (e) {
      return NextResponse.json({ error: softVaultFaceStorageError(e) }, { status: 400 });
    }
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data" }, { status: 400 });
  }

  const file = form.get("still_file") ?? form.get("face_file") ?? form.get("file");
  if (!(file instanceof File) || file.size <= 0) {
    return NextResponse.json({ error: "still_file or face_file required" }, { status: 400 });
  }

  const validation = validateVaultFaceFile({
    contentType: file.type || "",
    byteSize: file.size,
    filename: file.name,
  });
  if (!validation.ok) {
    return NextResponse.json({ error: validation.message }, { status: 400 });
  }

  if (file.size > VAULT_FACE_DIRECT_MAX_BYTES) {
    return NextResponse.json(
      {
        error: "File too large for direct upload",
        code: "use_presign",
        max_direct_bytes: VAULT_FACE_DIRECT_MAX_BYTES,
      },
      { status: 413 },
    );
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = await uploadManualVaultViewcard({
      projectId,
      bytes,
      contentType: validation.mime,
      filename: file.name,
    });
    return NextResponse.json({
      ok: true,
      cover_preview_url: result.previewUrl,
      cover_record_id: "manual",
      cover_media_kind: result.kind,
      cover_mime: result.mime,
    });
  } catch (e) {
    return NextResponse.json({ error: softVaultFaceStorageError(e) }, { status: 400 });
  }
}
