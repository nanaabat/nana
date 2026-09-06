import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { canOpenPr, getProjectRole } from "@/lib/db/project-access";
import { casBlobStorageObjectPath, CAS_BUCKET } from "@/lib/cas/blob-path";

const MAX_BLOB_BYTES = 5 * 1024 * 1024 * 1024; // 5 GiB ceiling (plan limits can tighten later)

/**
 * Issue a signed upload URL so the client can PUT bytes directly to Storage,
 * bypassing Vercel body limits. Path is deterministic from user + sha256.
 *
 * Use HTTP 400 for bad input / unknown project; reserve 404 for missing routes only.
 * After getCurrentUser, prefer service-role signed URLs: CAD GoTrue Bearer JWTs
 * often cannot createSignedUploadUrl against Supabase Storage RLS.
 */
export async function handleCasUploadPresign(request: Request): Promise<Response> {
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
  const mimeType =
    String(body.mime_type || "application/octet-stream").trim() || "application/octet-stream";

  if (!projectId) {
    return NextResponse.json({ error: "project_id is required" }, { status: 400 });
  }
  if (hashAlgo !== "sha256" || !/^[a-f0-9]{64}$/.test(blobHash)) {
    return NextResponse.json(
      { error: "hash_algo=sha256 and a valid blob_hash are required" },
      { status: 400 },
    );
  }
  if (!Number.isFinite(byteSize) || byteSize <= 0 || byteSize > MAX_BLOB_BYTES) {
    return NextResponse.json({ error: "Invalid byte_size" }, { status: 400 });
  }

  // Match tip-cad route: any vault member who can open PRs (not owner-only).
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
    return NextResponse.json(
      { error: "Project not found or you do not have access." },
      { status: 400 },
    );
  }

  const admin = createSupabaseServiceRoleClient();
  const db = admin ?? (await createSupabaseServerClient());

  const { data: existing, error: casErr } = await db
    .from("cas_objects")
    .select("id, storage_path, byte_size, mime_type, created_at")
    .eq("owner_user_id", user.id)
    .eq("hash_algo", "sha256")
    .eq("blob_hash", blobHash)
    .eq("byte_size", byteSize)
    .maybeSingle();

  const casMsg = String(casErr?.message || "");
  if (casErr && !/cas_objects|relation .* does not exist|schema cache|PGRST/i.test(casMsg)) {
    return NextResponse.json({ error: casMsg }, { status: 500 });
  }

  if (existing?.id && existing?.storage_path) {
    return NextResponse.json({
      exists: true,
      supports_direct_upload: true,
      object: {
        id: String(existing.id),
        storage_path: String(existing.storage_path),
        byte_size: Number(existing.byte_size ?? byteSize),
        mime_type: existing.mime_type != null ? String(existing.mime_type) : null,
        created_at: String(existing.created_at || ""),
      },
    });
  }

  const objectPath = casBlobStorageObjectPath(user.id, blobHash);
  const storage = admin
    ? admin.storage.from(CAS_BUCKET)
    : (await createSupabaseServerClient()).storage.from(CAS_BUCKET);
  const { data: signed, error: signErr } = await storage.createSignedUploadUrl(objectPath, {
    upsert: true,
  });

  if (signErr || !signed?.signedUrl || !signed?.token) {
    return NextResponse.json(
      { error: signErr?.message || "Could not create signed upload URL" },
      { status: 500 },
    );
  }

  return NextResponse.json({
    exists: false,
    supports_direct_upload: true,
    bucket: CAS_BUCKET,
    path: objectPath,
    signedUrl: signed.signedUrl,
    token: signed.token,
    mime_type: mimeType,
    byte_size: byteSize,
  });
}
