import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";
import { getProjectRole } from "@/lib/db/project-access";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (role !== "owner") return NextResponse.json({ error: "Only owners can transfer vault ownership." }, { status: 403 });

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const targetUserId = String(body.target_user_id || "").trim();
  if (!targetUserId) return NextResponse.json({ error: "target_user_id is required." }, { status: 400 });
  if (targetUserId === user.id) return NextResponse.json({ error: "Target user already owns this vault." }, { status: 400 });

  const supabase = await createSupabaseServerClient();
  const { data: collab, error: collabErr } = await supabase
    .from("project_collaborators")
    .select("user_id")
    .eq("project_id", projectId)
    .eq("user_id", targetUserId)
    .maybeSingle();
  if (collabErr) return NextResponse.json({ error: collabErr.message }, { status: 500 });
  if (!collab) {
    return NextResponse.json({ error: "Target user must be a collaborator before transfer." }, { status: 400 });
  }

  const { error: updErr } = await supabase
    .from("projects")
    .update({ owner_id: targetUserId, updated_at: new Date().toISOString() })
    .eq("id", projectId)
    .eq("owner_id", user.id);
  if (updErr) return NextResponse.json({ error: updErr.message }, { status: 500 });

  // Keep prior owner as maintainer for continuity.
  await supabase.from("project_collaborators").upsert(
    {
      project_id: projectId,
      user_id: user.id,
      role: "maintainer",
      invited_by: targetUserId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "project_id,user_id", ignoreDuplicates: false }
  );

  return NextResponse.json({ ok: true, project_id: projectId, owner_id: targetUserId });
}

