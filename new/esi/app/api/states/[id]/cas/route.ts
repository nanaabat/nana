import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: stateId } = await params;
  if (!stateId) return NextResponse.json({ error: "State ID required" }, { status: 400 });

  const supabase = await createSupabaseServerClient();
  const { data: stateRow, error: stateErr } = await supabase
    .from("states")
    .select("id, project_id, projects!inner(owner_id)")
    .eq("id", stateId)
    .eq("projects.owner_id", user.id)
    .maybeSingle();
  if (stateErr) return NextResponse.json({ error: stateErr.message }, { status: 500 });
  if (!stateRow) return NextResponse.json({ error: "State not found" }, { status: 404 });

  const { data: files, error: filesErr } = await supabase
    .from("state_files")
    .select(
      "id, state_id, original_filename, artifact_role, storage_path, source_relative_path, sha256, hash_algo, canonical_hash, semantic_hash, cas_object_id, file_size_bytes, created_at"
    )
    .eq("state_id", stateId)
    .order("created_at", { ascending: true });
  if (filesErr) return NextResponse.json({ error: filesErr.message }, { status: 500 });

  const casIds = [
    ...new Set(
      ((files ?? []) as Record<string, unknown>[])
        .map((f) => String(f.cas_object_id || "").trim())
        .filter(Boolean)
    ),
  ];

  const casById = new Map<string, Record<string, unknown>>();
  if (casIds.length) {
    const { data: casRows, error: casErr } = await supabase
      .from("cas_objects")
      .select("id, owner_user_id, hash_algo, blob_hash, byte_size, storage_path, mime_type, created_at")
      .in("id", casIds);
    if (casErr) {
      const msg = String(casErr.message || "");
      if (!/cas_objects|relation .* does not exist|schema cache|PGRST/i.test(msg)) {
        return NextResponse.json({ error: msg }, { status: 500 });
      }
    } else {
      for (const row of (casRows ?? []) as Record<string, unknown>[]) {
        const id = String(row.id || "").trim();
        if (id) casById.set(id, row);
      }
    }
  }

  const rows = ((files ?? []) as Record<string, unknown>[]).map((f) => {
    const casId = String(f.cas_object_id || "").trim() || null;
    const cas = casId ? casById.get(casId) || null : null;
    const stateFilePath = String(f.storage_path || "");
    const casPath = cas ? String(cas.storage_path || "") : "";
    return {
      id: String(f.id || ""),
      state_id: String(f.state_id || ""),
      original_filename: String(f.original_filename || ""),
      artifact_role: String(f.artifact_role || ""),
      source_relative_path: f.source_relative_path != null ? String(f.source_relative_path) : null,
      file_size_bytes: Number(f.file_size_bytes ?? 0),
      hash_algo: f.hash_algo != null ? String(f.hash_algo) : "sha256",
      sha256: String(f.sha256 || ""),
      canonical_hash: f.canonical_hash != null ? String(f.canonical_hash) : null,
      semantic_hash: f.semantic_hash != null ? String(f.semantic_hash) : null,
      cas_object_id: casId,
      storage_path: stateFilePath,
      resolved_storage_path: casPath || stateFilePath,
      resolution_source: casPath ? "cas_object" : "state_file",
      cas_object: cas
        ? {
            id: String(cas.id || ""),
            owner_user_id: String(cas.owner_user_id || ""),
            hash_algo: String(cas.hash_algo || ""),
            blob_hash: String(cas.blob_hash || ""),
            byte_size: Number(cas.byte_size ?? 0),
            storage_path: String(cas.storage_path || ""),
            mime_type: cas.mime_type != null ? String(cas.mime_type) : null,
            created_at: String(cas.created_at || ""),
          }
        : null,
      created_at: String(f.created_at || ""),
    };
  });

  return NextResponse.json({
    ok: true,
    state_id: stateId,
    total_files: rows.length,
    cas_linked_files: rows.filter((r) => r.cas_object_id).length,
    files: rows,
  });
}

