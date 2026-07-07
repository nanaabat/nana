import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";
import { getProjectRole } from "@/lib/db/project-access";

const VALID_ROLES = ["maintainer", "reviewer", "contributor", "viewer"] as const;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (role === "none") return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("project_collaborators")
    .select("id, project_id, user_id, role, invited_by, created_at, updated_at")
    .eq("project_id", projectId)
    .order("updated_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, role, collaborators: data ?? [] });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (role !== "owner") return NextResponse.json({ error: "Only owners can manage collaborators." }, { status: 403 });

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const userId = String(body.user_id || "").trim();
  const setRole = String(body.role || "").trim();
  if (!userId) return NextResponse.json({ error: "user_id is required." }, { status: 400 });
  if (!VALID_ROLES.includes(setRole as (typeof VALID_ROLES)[number])) {
    return NextResponse.json({ error: "Invalid collaborator role." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("project_collaborators").upsert(
    {
      id: crypto.randomUUID(),
      project_id: projectId,
      user_id: userId,
      role: setRole,
      invited_by: user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "project_id,user_id", ignoreDuplicates: false }
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

