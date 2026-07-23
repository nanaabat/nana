import { after, NextResponse } from "next/server";
import crypto from "node:crypto";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { canManageCollaborators, getProjectRole } from "@/lib/db/project-access";
import {
  hasReachedCollaboratorCap,
  isUnlimitedCollaborators,
  resolvePlanForUser,
} from "@/lib/billing/resolve-plan";
import { planLimits } from "@/lib/constants/plans";
import { collaboratorCapMessage } from "@/lib/ooo/mist-grants";
import {
  getProfileByHandleAny,
  getProfileByUserId,
} from "@/lib/db/profiles";
import {
  buildVaultFirstClonePackage,
  createPendingVaultInvite,
  findAuthUserIdByEmail,
  isValidInviteEmail,
  isVaultCollabRole,
  listPendingVaultInvites,
  normalizeInviteEmail,
  upsertProjectCollaborator,
  vaultInviteAcceptUrl,
  type VaultCollabRole,
} from "@/lib/db/vault-collaborator-invites";
import { sendVaultCollaboratorInviteEmail } from "@/lib/email/send-vault-collaborator-invite-email";
import { env } from "@/config/env";

export const maxDuration = 60;

function looksLikeEmail(raw: string): boolean {
  return raw.includes("@");
}

async function projectMeta(projectId: string): Promise<{ title: string; owner_id: string | null }> {
  const admin = createSupabaseServiceRoleClient();
  const client = admin ?? (await createSupabaseServerClient());
  const { data } = await client
    .from("projects")
    .select("title, owner_id")
    .eq("id", projectId)
    .maybeSingle();
  return {
    title: String((data as { title?: string } | null)?.title || "Vault"),
    owner_id: data?.owner_id ? String(data.owner_id) : null,
  };
}

async function resolveVaultOwnerPlan(
  ownerId: string,
  actor: { id: string; email?: string | null }
) {
  if (ownerId === actor.id) return resolvePlanForUser(ownerId, actor.email);
  const admin = createSupabaseServiceRoleClient();
  let ownerEmail: string | null = null;
  if (admin) {
    try {
      const { data } = await admin.auth.admin.getUserById(ownerId);
      ownerEmail = data.user?.email ?? null;
    } catch {
      ownerEmail = null;
    }
  }
  return resolvePlanForUser(ownerId, ownerEmail);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const role = await getProjectRole(projectId, user.id);
  if (role === "none") return NextResponse.json({ error: "Project not found" }, { status: 404 });
  // Members only see their own RLS row; use service role after membership check for full roster.
  const admin = createSupabaseServiceRoleClient();
  const supabase = admin ?? (await createSupabaseServerClient());
  const { data, error } = await supabase
    .from("project_collaborators")
    .select("id, project_id, user_id, role, invited_by, created_at, updated_at")
    .eq("project_id", projectId)
    .order("updated_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const rows = data ?? [];
  const collaborators = await Promise.all(
    rows.map(async (row) => {
      const profile = await getProfileByUserId(String(row.user_id)).catch(() => null);
      return {
        ...row,
        handle: profile?.handle ?? null,
        display_name: profile?.display_name ?? null,
        avatar_url: profile?.avatar_url ?? null,
      };
    })
  );

  const canManage = canManageCollaborators(role);
  const pending_invites = canManage
    ? await listPendingVaultInvites(projectId).catch(() => [])
    : [];

  const { owner_id } = await projectMeta(projectId);
  const seatOwnerId = owner_id || user.id;
  const plan = await resolveVaultOwnerPlan(seatOwnerId, user);
  const maxCollaborators = planLimits[plan].maxCollaborators;
  return NextResponse.json({
    ok: true,
    role,
    can_manage: canManage,
    collaborators,
    pending_invites,
    mist: {
      max_collaborators: maxCollaborators,
      unlimited_collaborators: isUnlimitedCollaborators(plan),
      collaborator_count: collaborators.length,
      pending_invite_count: pending_invites.length,
    },
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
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

  const setRole = String(body.role || "").trim();
  if (!isVaultCollabRole(setRole)) {
    return NextResponse.json({ error: "Invalid collaborator role." }, { status: 400 });
  }

  const handleRaw = String(body.handle || "").trim();
  const emailRaw = String(body.email || "").trim();
  const userIdRaw = String(body.user_id || "").trim();
  const queryRaw = String(body.query || body.invite || "").trim();

  let targetUserId = userIdRaw;
  let inviteEmail = normalizeInviteEmail(emailRaw);

  if (!targetUserId && handleRaw) {
    const profile = await getProfileByHandleAny(handleRaw);
    if (!profile) {
      return NextResponse.json({ error: "No user found with that username." }, { status: 404 });
    }
    targetUserId = profile.user_id;
  }

  if (!targetUserId && !inviteEmail && queryRaw) {
    if (looksLikeEmail(queryRaw)) {
      inviteEmail = normalizeInviteEmail(queryRaw);
    } else {
      const profile = await getProfileByHandleAny(queryRaw.replace(/^@+/, ""));
      if (profile) targetUserId = profile.user_id;
      else {
        return NextResponse.json(
          { error: "No user found with that username. Use an email to send an invite." },
          { status: 404 }
        );
      }
    }
  }

  if (!targetUserId && inviteEmail) {
    if (!isValidInviteEmail(inviteEmail)) {
      return NextResponse.json({ error: "Invalid email address." }, { status: 400 });
    }
    const existingId = await findAuthUserIdByEmail(inviteEmail);
    if (existingId) targetUserId = existingId;
  }

  const { title, owner_id: ownerId } = await projectMeta(projectId);
  if (!ownerId) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const rosterClient = createSupabaseServiceRoleClient() ?? (await createSupabaseServerClient());
  const { data: existing, error: existingErr } = await rosterClient
    .from("project_collaborators")
    .select("id, user_id")
    .eq("project_id", projectId);
  if (existingErr) return NextResponse.json({ error: existingErr.message }, { status: 500 });

  const rows = existing ?? [];
  const pending = await listPendingVaultInvites(projectId).catch(() => []);
  const seatCount = rows.length + pending.length;
  const ownerPlan = await resolveVaultOwnerPlan(ownerId, user);

  if (targetUserId) {
    if (targetUserId === ownerId) {
      return NextResponse.json({ error: "The vault owner is already on the vault." }, { status: 400 });
    }
    const already = rows.some((r) => String(r.user_id) === targetUserId);
    if (!already) {
      const max = planLimits[ownerPlan].maxCollaborators;
      if (hasReachedCollaboratorCap(ownerPlan, seatCount)) {
        return NextResponse.json(
          {
            error: collaboratorCapMessage(ownerPlan),
            mist: {
              max_collaborators: max,
              unlimited_collaborators: isUnlimitedCollaborators(ownerPlan),
            },
          },
          { status: 403 }
        );
      }
    }

    try {
      await upsertProjectCollaborator({
        projectId,
        userId: targetUserId,
        role: setRole as VaultCollabRole,
        invitedBy: user.id,
      });
    } catch (e) {
      const { error } = await rosterClient.from("project_collaborators").upsert(
        {
          id: crypto.randomUUID(),
          project_id: projectId,
          user_id: targetUserId,
          role: setRole,
          invited_by: user.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "project_id,user_id", ignoreDuplicates: false }
      );
      if (error) {
        const message = e instanceof Error ? e.message : error.message;
        return NextResponse.json({ error: message }, { status: 500 });
      }
    }

    const first_clone = await buildVaultFirstClonePackage({
      projectId,
      role: setRole as VaultCollabRole,
    });
    const profile = await getProfileByUserId(targetUserId).catch(() => null);
    return NextResponse.json({
      ok: true,
      mode: already ? "updated" : "added",
      collaborator: {
        user_id: targetUserId,
        role: setRole,
        handle: profile?.handle ?? null,
        display_name: profile?.display_name ?? null,
      },
      first_clone,
    });
  }

  if (!inviteEmail) {
    return NextResponse.json(
      { error: "Provide a username, user id, or email." },
      { status: 400 }
    );
  }

  const max = planLimits[ownerPlan].maxCollaborators;
  const pendingForEmail = pending.some((p) => normalizeInviteEmail(p.email) === inviteEmail);
  if (!pendingForEmail && hasReachedCollaboratorCap(ownerPlan, seatCount)) {
    return NextResponse.json(
      {
        error: collaboratorCapMessage(ownerPlan),
        mist: {
          max_collaborators: max,
          unlimited_collaborators: isUnlimitedCollaborators(ownerPlan),
        },
      },
      { status: 403 }
    );
  }

  try {
    const { invite, token } = await createPendingVaultInvite({
      projectId,
      email: inviteEmail,
      role: setRole as VaultCollabRole,
      invitedBy: user.id,
    });
    const acceptUrl = vaultInviteAcceptUrl(token, env.NEXT_PUBLIC_APP_URL);
    const inviterLabel =
      (await getProfileByUserId(user.id).catch(() => null))?.handle ||
      user.email ||
      "A teammate";

    after(async () => {
      await sendVaultCollaboratorInviteEmail({
        to: inviteEmail,
        vaultTitle: title,
        inviterLabel: inviterLabel.startsWith("@") ? inviterLabel : `@${inviterLabel}`,
        role: setRole,
        acceptUrl,
      }).catch((err) => {
        console.error("[vault-invite-email]", err);
      });
    });

    return NextResponse.json({
      ok: true,
      mode: "invited",
      invite: {
        id: invite.id,
        email: invite.email,
        role: invite.role,
        expires_at: invite.expires_at,
        status: invite.status,
      },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to create invite";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
