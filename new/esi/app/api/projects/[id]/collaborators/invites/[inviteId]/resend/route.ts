import { after, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { canManageCollaborators, getProjectRole } from "@/lib/db/project-access";
import { getProfileByUserId } from "@/lib/db/profiles";
import {
  resendPendingVaultInvite,
  vaultInviteAcceptUrl,
} from "@/lib/db/vault-collaborator-invites";
import { sendVaultCollaboratorInviteEmail } from "@/lib/email/send-vault-collaborator-invite-email";
import { env } from "@/config/env";

export const maxDuration = 60;

export async function POST(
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
    const { invite, token } = await resendPendingVaultInvite({ projectId, inviteId });
    const admin = createSupabaseServiceRoleClient();
    const client = admin ?? (await createSupabaseServerClient());
    const { data: project } = await client
      .from("projects")
      .select("title")
      .eq("id", projectId)
      .maybeSingle();
    const title = String((project as { title?: string } | null)?.title || "Vault");
    const acceptUrl = vaultInviteAcceptUrl(token, env.NEXT_PUBLIC_APP_URL);
    const inviterLabel =
      (await getProfileByUserId(user.id).catch(() => null))?.handle ||
      user.email ||
      "A teammate";

    after(async () => {
      await sendVaultCollaboratorInviteEmail({
        to: invite.email,
        vaultTitle: title,
        inviterLabel: inviterLabel.startsWith("@") ? inviterLabel : `@${inviterLabel}`,
        role: invite.role,
        acceptUrl,
      }).catch((err) => {
        console.error("[vault-invite-resend]", err);
      });
    });

    return NextResponse.json({
      ok: true,
      invite: {
        id: invite.id,
        email: invite.email,
        role: invite.role,
        expires_at: invite.expires_at,
        status: invite.status,
      },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to resend invite";
    const status = /not found/i.test(message) ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
