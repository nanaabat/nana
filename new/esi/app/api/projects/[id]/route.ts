import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { deleteProject, getProjectForMember } from "@/lib/db/projects";
import { canChangeVaultSettings, getProjectRole } from "@/lib/db/project-access";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }

  try {
    const project = await getProjectForMember(id, user.id);
    if (!project) {
      return NextResponse.json({ error: "Vault not found" }, { status: 404 });
    }
    return NextResponse.json(project);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load project";
    console.error("[api/projects/:id] load failed", id, message);
    return NextResponse.json(
      { error: "Failed to load project", detail: message },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }

  try {
    const ok = await deleteProject(id, user.id);
    if (!ok) {
      return NextResponse.json(
        { error: "Project not found or you don't have permission to delete it" },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete project" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const title = body.title != null ? String(body.title).trim() : null;
  const visibility = body.visibility != null ? String(body.visibility).trim() : null;
  if (title != null) {
    if (!title || title.length < 2) {
      return NextResponse.json({ error: "Vault name must be at least 2 characters." }, { status: 400 });
    }
    if (title.length > 120) {
      return NextResponse.json({ error: "Vault name must be 120 characters or fewer." }, { status: 400 });
    }
  }
  if (visibility != null && !["private", "unlisted", "public"].includes(visibility)) {
    return NextResponse.json({ error: "Invalid visibility value." }, { status: 400 });
  }
  if (title == null && visibility == null) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  const role = await getProjectRole(id, user.id);
  if (!canChangeVaultSettings(role)) {
    return NextResponse.json({ error: "Only owners can update vault settings." }, { status: 403 });
  }

  // Session and owner role were checked above; retain the owner predicate on the write.
  const supabase = createSupabaseServiceRoleClient();
  if (!supabase) return NextResponse.json({ error: "Vault settings are temporarily unavailable." }, { status: 503 });
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (title != null) update.title = title;
  if (visibility != null) update.visibility = visibility;
  const { data, error } = await supabase
    .from("projects")
    .update(update)
    .eq("id", id)
    .eq("owner_id", user.id)
    .select("id, title, visibility, updated_at")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Only owners can update vault settings." }, { status: 403 });
  return NextResponse.json({ ok: true, project: data });
}
