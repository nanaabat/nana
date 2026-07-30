import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { canManageCollaborators, getProjectRole } from "@/lib/db/project-access";
import { getVaultLinkByProjectId } from "@/lib/db/ooo-vault-links";
import { ejectMistLiveSeats } from "@/lib/ooo/mist-eject";
import { isVaultCollabRole } from "@/lib/db/vault-collaborator-invites";

async function projectOwnerId(projectId: string): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  const client = admin ?? (await createSupabaseServerClient());
  const { data } = await client.from("projects").select("owner_id").eq("id", projectId).maybeSingle();
  return data?.owner_id ? String(data.owner_id) : null;
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; userId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId, userId: targetUserId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (!canManageCollaborators(role)) {
    return NextResponse.json(
      { error: "Only owners and maintainers can manage collaborators." },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const nextRole = String(body.role || "").trim();
  if (!isVaultCollabRole(nextRole)) {
    return NextResponse.json({ error: "Invalid collaborator role." }, { status: 400 });
  }

  const ownerId = await projectOwnerId(projectId);
  if (!ownerId) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  if (targetUserId === ownerId) {
    return NextResponse.json({ error: "Cannot change the vault owner's role here." }, { status: 400 });
  }

  const admin = createSupabaseServiceRoleClient();
  const client = admin ?? (await createSupabaseServerClient());
  const { data: existing, error: existingErr } = await client
    .from("project_collaborators")
    .select("id")
    .eq("project_id", projectId)
    .eq("user_id", targetUserId)
    .maybeSingle();
  if (existingErr) return NextResponse.json({ error: existingErr.message }, { status: 500 });
  if (!existing) {
    return NextResponse.json(
      { error: "Collaborator not found. Invite them first." },
      { status: 404 }
    );
  }

  const { error: updateErr } = await client
    .from("project_collaborators")
    .update({
      role: nextRole,
      invited_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("project_id", projectId)
    .eq("user_id", targetUserId);
  if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 });

  return NextResponse.json({ ok: true, user_id: targetUserId, role: nextRole });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; userId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId, userId: targetUserId } = await params;
  const role = await getProjectRole(projectId, user.id);

  const selfLeave = targetUserId === user.id;
  if (!selfLeave && !canManageCollaborators(role)) {
    return NextResponse.json(
      { error: "Only owners and maintainers can manage collaborators." },
      { status: 403 }
    );
  }
  if (selfLeave && role === "owner") {
    return NextResponse.json(
      { error: "Owners cannot leave their vault. Transfer ownership first." },
      { status: 400 }
    );
  }
  if (selfLeave && role === "none") {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const ownerId = await projectOwnerId(projectId);
  if (ownerId && targetUserId === ownerId) {
    return NextResponse.json({ error: "Cannot remove the vault owner." }, { status: 400 });
  }

  const admin = createSupabaseServiceRoleClient();
  const supabase = admin ?? (await createSupabaseServerClient());
  const { error } = await supabase
    .from("project_collaborators")
    .delete()
    .eq("project_id", projectId)
    .eq("user_id", targetUserId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let mist_eject: { ok: boolean; ejected_sessions?: number; error?: string } | undefined;
  const link = await getVaultLinkByProjectId(projectId);
  if (link) {
    mist_eject = await ejectMistLiveSeats({
      ownerUserId: ownerId || user.id,
      vaultId: link.vault_id,
      revokedUserId: targetUserId,
    });
  }

  return NextResponse.json({ ok: true, mist_eject, left: selfLeave });
}
