import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";
import { objectStore } from "@/lib/storage/object-store";

const STORAGE_BUCKET = "state-files";

function sha256Hex(buf: ArrayBuffer): string {
  return createHash("sha256").update(Buffer.from(buf)).digest("hex");
}

export async function POST(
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
    .select("id, storage_path, original_filename, sha256, hash_algo")
    .eq("state_id", stateId)
    .order("created_at", { ascending: true });
  if (filesErr) return NextResponse.json({ error: filesErr.message }, { status: 500 });

  const out: Array<Record<string, unknown>> = [];
  for (const row of (files ?? []) as Record<string, unknown>[]) {
    const fileId = String(row.id || "");
    const storagePath = String(row.storage_path || "");
    const filename = String(row.original_filename || "");
    const expected = String(row.sha256 || "").toLowerCase();
    const algo = String(row.hash_algo || "sha256").toLowerCase();
    if (!storagePath || !expected) {
      out.push({
        file_id: fileId,
        filename,
        storage_path: storagePath,
        status: "invalid_metadata",
        ok: false,
      });
      continue;
    }
    if (algo !== "sha256") {
      out.push({
        file_id: fileId,
        filename,
        storage_path: storagePath,
        status: "unsupported_algo",
        ok: false,
        hash_algo: algo,
      });
      continue;
    }

    const { data: blob, error: dlErr } = await objectStore(STORAGE_BUCKET).download(storagePath);
    if (dlErr || !blob) {
      out.push({
        file_id: fileId,
        filename,
        storage_path: storagePath,
        status: "missing",
        ok: false,
        error: String(dlErr?.message || "download_failed"),
      });
      continue;
    }
    const actual = sha256Hex(await blob.arrayBuffer());
    const ok = actual.toLowerCase() === expected;
    out.push({
      file_id: fileId,
      filename,
      storage_path: storagePath,
      hash_algo: "sha256",
      expected_sha256: expected,
      actual_sha256: actual,
      status: ok ? "verified" : "mismatch",
      ok,
    });
  }

  const summary = {
    total: out.length,
    verified: out.filter((x) => x.status === "verified").length,
    mismatch: out.filter((x) => x.status === "mismatch").length,
    missing: out.filter((x) => x.status === "missing").length,
    invalid_metadata: out.filter((x) => x.status === "invalid_metadata").length,
    unsupported_algo: out.filter((x) => x.status === "unsupported_algo").length,
  };

  return NextResponse.json({
    ok: summary.mismatch === 0 && summary.missing === 0 && summary.invalid_metadata === 0 && summary.unsupported_algo === 0,
    state_id: stateId,
    summary,
    results: out,
  });
}

