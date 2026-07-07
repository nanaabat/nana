import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const hashAlgo = String(body.hash_algo || "sha256").trim().toLowerCase();
  const blobHash = String(body.blob_hash || "").trim().toLowerCase();
  const byteSize = Number(body.byte_size ?? 0);
  if (hashAlgo !== "sha256" || !blobHash) {
    return NextResponse.json({ error: "hash_algo=sha256 and blob_hash are required" }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const q = supabase
    .from("cas_objects")
    .select("id, hash_algo, blob_hash, byte_size, storage_path, mime_type, created_at")
    .eq("owner_user_id", user.id)
    .eq("hash_algo", "sha256")
    .eq("blob_hash", blobHash)
    .limit(1);
  const { data, error } = await (byteSize > 0 ? q.eq("byte_size", byteSize) : q);
  if (error) {
    const msg = String(error.message || "");
    if (/cas_objects|relation .* does not exist|schema cache|PGRST/i.test(msg)) {
      return NextResponse.json({ exists: false, disabled: true, supports_hash_ref: true });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
  const row = Array.isArray(data) && data.length ? (data[0] as Record<string, unknown>) : null;
  if (!row?.id) return NextResponse.json({ exists: false, supports_hash_ref: true });
  return NextResponse.json({
    exists: true,
    supports_hash_ref: true,
    object: {
      id: String(row.id || ""),
      hash_algo: String(row.hash_algo || "sha256"),
      blob_hash: String(row.blob_hash || ""),
      byte_size: Number(row.byte_size ?? 0),
      storage_path: String(row.storage_path || ""),
      mime_type: row.mime_type != null ? String(row.mime_type) : null,
      created_at: String(row.created_at || ""),
    },
  });
}

