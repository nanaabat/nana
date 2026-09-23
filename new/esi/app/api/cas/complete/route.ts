import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";
import { canOpenPr, getProjectRole } from "@/lib/db/project-access";
import { casBlobStorageObjectPath, CAS_BUCKET } from "@/lib/cas/blob-path";
import { objectStore } from "@/lib/storage/object-store";

/**
 * After client PUTs bytes to the signed URL, register `cas_objects` (idempotent).
 * Verifies the object exists in Storage (size) when service role is available.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const projectId = String(body.project_id || "").trim();
  const hashAlgo = String(body.hash_algo || "sha256").trim().toLowerCase();
  const blobHash = String(body.blob_hash || "").trim().toLowerCase();
  const byteSize = Number(body.byte_size ?? 0);
  const mimeType = String(body.mime_type || "application/octet-stream").trim() || "application/octet-stream";
  const filename = String(body.filename || "artifact.bin").trim().slice(0, 500) || "artifact.bin";

  if (!projectId) {
    return NextResponse.json({ error: "project_id is required" }, { status: 400 });
  }
  if (hashAlgo !== "sha256" || !/^[a-f0-9]{64}$/.test(blobHash)) {
    return NextResponse.json({ error: "hash_algo=sha256 and a valid blob_hash are required" }, { status: 400 });
  }
  if (!Number.isFinite(byteSize) || byteSize <= 0) {
    return NextResponse.json({ error: "Invalid byte_size" }, { status: 400 });
  }

  const role = await getProjectRole(projectId, user.id);
  if (!canOpenPr(role)) {
    return NextResponse.json(
      { error: "Project not found or you do not have access." },
      { status: 400 }
    );
  }

  const objectPath = casBlobStorageObjectPath(user.id, blobHash);

  // HEAD the object the client just PUT (S3 truth), then record it in the index.
  const { data: stat, error: statErr } = await objectStore(CAS_BUCKET).stat(objectPath);
  if (statErr) {
    return NextResponse.json({ error: `Storage check failed: ${statErr.message}` }, { status: 500 });
  }
  if (!stat) {
    return NextResponse.json(
      { error: "Uploaded object not found in storage. Retry the upload step." },
      { status: 400 }
    );
  }
  const metaSize = Number(stat.size);
  if (Number.isFinite(metaSize) && metaSize > 0 && metaSize !== byteSize) {
    return NextResponse.json(
      { error: "Uploaded size does not match declared byte_size (hash mismatch?)." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: existing, error: readErr } = await supabase
    .from("cas_objects")
    .select("id, storage_path, byte_size, mime_type, created_at")
    .eq("owner_user_id", user.id)
    .eq("hash_algo", "sha256")
    .eq("blob_hash", blobHash)
    .eq("byte_size", byteSize)
    .maybeSingle();

  const readMsg = String(readErr?.message || "");
  if (readErr && !/cas_objects|relation .* does not exist|schema cache|PGRST/i.test(readMsg)) {
    return NextResponse.json({ error: readMsg }, { status: 500 });
  }

  if (existing?.id) {
    return NextResponse.json({
      ok: true,
      already_registered: true,
      cas_object_id: String(existing.id),
      storage_path: String(existing.storage_path || objectPath),
    });
  }

  // Bytes are already in Storage. If cas_objects is missing on this host, still succeed
  // so tip-cad / commits can attach state_files by storage_path.
  if (/cas_objects|relation .* does not exist|schema cache|PGRST/i.test(readMsg)) {
    return NextResponse.json({
      ok: true,
      already_registered: false,
      cas_schema_missing: true,
      cas_object_id: null,
      storage_path: objectPath,
      filename,
    });
  }

  const casObjectId = crypto.randomUUID();
  const { error: insErr } = await supabase.from("cas_objects").insert({
    id: casObjectId,
    owner_user_id: user.id,
    hash_algo: "sha256",
    blob_hash: blobHash,
    byte_size: byteSize,
    storage_path: objectPath,
    mime_type: mimeType,
  });

  if (insErr) {
    const msg = String(insErr.message || "");
    const isDup = /duplicate key|unique/i.test(msg);
    if (isDup) {
      const { data: again } = await supabase
        .from("cas_objects")
        .select("id, storage_path")
        .eq("owner_user_id", user.id)
        .eq("hash_algo", "sha256")
        .eq("blob_hash", blobHash)
        .eq("byte_size", byteSize)
        .maybeSingle();
      if (again?.id) {
        return NextResponse.json({
          ok: true,
          already_registered: true,
          cas_object_id: String(again.id),
          storage_path: String(again.storage_path || objectPath),
        });
      }
    }
    if (/cas_objects|relation .* does not exist|schema cache|PGRST|row-level security/i.test(msg)) {
      return NextResponse.json({
        ok: true,
        already_registered: false,
        cas_schema_missing: true,
        cas_object_id: null,
        storage_path: objectPath,
        filename,
      });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    already_registered: false,
    cas_object_id: casObjectId,
    storage_path: objectPath,
    filename,
  });
}
