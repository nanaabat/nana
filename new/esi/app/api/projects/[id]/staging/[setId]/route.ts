import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectById } from "@/lib/db/projects";
import { createSupabaseServerClient } from "@/lib/db/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; setId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: projectId, setId } = await params;
  if (!projectId || !setId) {
    return NextResponse.json({ error: "Project and staging set IDs are required" }, { status: 400 });
  }
  const project = await getProjectById(projectId, user.id);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const supabase = await createSupabaseServerClient();
  const { data: setRow, error: setErr } = await supabase
    .from("ooo_staged_sets")
    .select("id, project_id, user_id, status, name, base_state_id, intent_note, committed_state_id, created_at, updated_at")
    .eq("id", setId)
    .eq("project_id", projectId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (setErr) return NextResponse.json({ error: setErr.message }, { status: 500 });
  if (!setRow) return NextResponse.json({ error: "Staging set not found" }, { status: 404 });

  const { data: items, error: itemsErr } = await supabase
    .from("ooo_staged_items")
    .select("id, staged_set_id, relative_path, operation, role_hint, staged, source_sha256, target_sha256, metadata, created_at, updated_at")
    .eq("staged_set_id", setId)
    .order("updated_at", { ascending: false })
    .limit(200);
  if (itemsErr) return NextResponse.json({ error: itemsErr.message }, { status: 500 });

  return NextResponse.json({
    ok: true,
    staging_set: {
      ...setRow,
      items: items ?? [],
    },
  });
}

