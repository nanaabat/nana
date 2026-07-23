import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canManageCollaborators, getProjectRole } from "@/lib/db/project-access";
import { revokePendingVaultInvite } from "@/lib/db/vault-collaborator-invites";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; inviteId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: projectId, inviteId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (!canManageCollaborators(role)) {
    return NextResponse.json(
      { error: "Only owners and maintainers can manage invites." },
      { status: 403 }
    );
  }

  try {
    await revokePendingVaultInvite({ projectId, inviteId });
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to revoke invite";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
