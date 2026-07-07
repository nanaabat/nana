import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectById } from "@/lib/db/projects";
import { createSupabaseServerClient } from "@/lib/db/server";

export async function POST(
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
  const { data: row, error: readErr } = await supabase
    .from("ooo_staged_sets")
    .select("id, status")
    .eq("id", setId)
    .eq("project_id", projectId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (readErr) return NextResponse.json({ error: readErr.message }, { status: 500 });
  if (!row) return NextResponse.json({ error: "Staging set not found" }, { status: 404 });
  if (row.status !== "open") {
    return NextResponse.json({ error: "Only open staging sets can be discarded." }, { status: 400 });
  }

  const { error: updErr } = await supabase
    .from("ooo_staged_sets")
    .update({
      status: "discarded",
      updated_at: new Date().toISOString(),
    })
    .eq("id", setId)
    .eq("project_id", projectId)
    .eq("user_id", user.id);
  if (updErr) return NextResponse.json({ error: updErr.message }, { status: 500 });

  return NextResponse.json({ ok: true, staging_set_id: setId, status: "discarded" });
}

