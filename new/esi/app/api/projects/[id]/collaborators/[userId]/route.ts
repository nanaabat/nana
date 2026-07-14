import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";
import { getProjectRole } from "@/lib/db/project-access";
import { getVaultLinkByProjectId } from "@/lib/db/ooo-vault-links";
import { ejectMistLiveSeats } from "@/lib/ooo/mist-eject";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; userId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId, userId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (role !== "owner") return NextResponse.json({ error: "Only owners can manage collaborators." }, { status: 403 });
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("project_collaborators")
    .delete()
    .eq("project_id", projectId)
    .eq("user_id", userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Mist V7: drop any live seats for the revoked user (best-effort).
  let mist_eject: { ok: boolean; ejected_sessions?: number; error?: string } | undefined;
  const link = await getVaultLinkByProjectId(projectId);
  if (link) {
    mist_eject = await ejectMistLiveSeats({
      ownerUserId: user.id,
      vaultId: link.vault_id,
      revokedUserId: userId,
    });
  }

  return NextResponse.json({ ok: true, mist_eject });
}
