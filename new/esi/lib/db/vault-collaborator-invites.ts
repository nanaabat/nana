import crypto from "node:crypto";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getVaultLinkByProjectId } from "@/lib/db/ooo-vault-links";
import { env } from "@/config/env";
import { sha256Hex } from "@/lib/security/bearer-token-limits";
import { buildVaultBindPayload, type VaultBindPayload } from "@/lib/ooo/vault-bind";
import {
  actorHandleFromIdentity,
  resolveWriteLane,
} from "@/lib/ooo/doud-collab-branch";

export const VAULT_COLLAB_ROLES = ["maintainer", "reviewer", "contributor", "viewer"] as const;
export type VaultCollabRole = (typeof VAULT_COLLAB_ROLES)[number];

export const VAULT_INVITE_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

export type VaultCollaboratorInviteRow = {
  id: string;
  project_id: string;
  email: string;
  role: VaultCollabRole;
  invited_by: string;
  status: "pending" | "accepted" | "revoked" | "expired";
  accepted_by: string | null;
  accepted_at: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
};

export type VaultFirstClonePackage = {
  project_id: string;
  title: string;
  role: VaultCollabRole | "owner";
  vault_id: string | null;
  esi_project_url: string;
  /** Same sidecar a team download gets, so a person you invited can Connect. */
  vault_bind: VaultBindPayload | null;
  working_branch: string | null;
  open_paths: {
    web_project: string;
    web_time_machine: string;
  };
  tips: {
    desk: string;
    echo: string;
    gos: string;
  };
};

function isMissingTable(message: string): boolean {
  return /vault_collaborator_invites|relation|does not exist/i.test(message);
}

export function normalizeInviteEmail(raw: string): string {
  return String(raw || "").trim().toLowerCase();
}

export function isValidInviteEmail(email: string): boolean {
  if (email.length < 3 || email.length > 320) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isVaultCollabRole(role: string): role is VaultCollabRole {
  return (VAULT_COLLAB_ROLES as readonly string[]).includes(role);
}

export function mintVaultInviteToken(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(32).toString("base64url");
  return { token, tokenHash: sha256Hex(token) };
}

export function vaultInviteAcceptUrl(token: string, baseUrl = env.NEXT_PUBLIC_APP_URL): string {
  const base = baseUrl.replace(/\/+$/, "");
  return `${base}/vault-invite/${encodeURIComponent(token)}`;
}

type AuthUserLite = { id: string; email?: string | null };

/** Resolve auth user by email when service-role admin API supports it. */
export async function findAuthUserIdByEmail(email: string): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const normalized = normalizeInviteEmail(email);

  const authAdmin = admin.auth.admin as {
    getUserByEmail?: (email: string) => Promise<{
      data: { user: AuthUserLite | null };
      error: { message: string } | null;
    }>;
  };

  if (typeof authAdmin.getUserByEmail === "function") {
    try {
      const { data, error } = await authAdmin.getUserByEmail(normalized);
      if (!error && data.user?.id) return data.user.id;
    } catch {
      /* fall through */
    }
  }

  // Fallback: profile email is not stored on esi_profiles; no alternate lookup.
  return null;
}

export async function listPendingVaultInvites(
  projectId: string
): Promise<VaultCollaboratorInviteRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const nowIso = new Date().toISOString();
  const { data, error } = await admin
    .from("vault_collaborator_invites")
    .select(
      "id, project_id, email, role, invited_by, status, accepted_by, accepted_at, expires_at, created_at, updated_at"
    )
    .eq("project_id", projectId)
    .eq("status", "pending")
    .gt("expires_at", nowIso)
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }

  return (data ?? []) as VaultCollaboratorInviteRow[];
}

export async function createPendingVaultInvite(input: {
  projectId: string;
  email: string;
  role: VaultCollabRole;
  invitedBy: string;
}): Promise<{ invite: VaultCollaboratorInviteRow; token: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const email = normalizeInviteEmail(input.email);
  if (!isValidInviteEmail(email)) throw new Error("Invalid email address.");
  if (!isVaultCollabRole(input.role)) throw new Error("Invalid collaborator role.");

  const { token, tokenHash } = mintVaultInviteToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + VAULT_INVITE_TTL_MS).toISOString();

  // Replace any prior pending invite for this email on the vault.
  await admin
    .from("vault_collaborator_invites")
    .update({ status: "revoked", updated_at: now.toISOString() })
    .eq("project_id", input.projectId)
    .eq("status", "pending")
    .eq("email", email);

  const { data, error } = await admin
    .from("vault_collaborator_invites")
    .insert({
      project_id: input.projectId,
      email,
      role: input.role,
      token_hash: tokenHash,
      invited_by: input.invitedBy,
      status: "pending",
      expires_at: expiresAt,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    })
    .select(
      "id, project_id, email, role, invited_by, status, accepted_by, accepted_at, expires_at, created_at, updated_at"
    )
    .single();

  if (error) {
    if (isMissingTable(error.message)) {
      throw new Error("Vault invite storage is not configured yet. Apply the latest Supabase migration.");
    }
    throw new Error(error.message);
  }

  return { invite: data as VaultCollaboratorInviteRow, token };
}

export async function revokePendingVaultInvite(input: {
  projectId: string;
  inviteId: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { error } = await admin
    .from("vault_collaborator_invites")
    .update({ status: "revoked", updated_at: new Date().toISOString() })
    .eq("id", input.inviteId)
    .eq("project_id", input.projectId)
    .eq("status", "pending");

  if (error) {
    if (isMissingTable(error.message)) return;
    throw new Error(error.message);
  }
}

/** Rotate token + expiry and return a fresh raw token for email resend. */
export async function resendPendingVaultInvite(input: {
  projectId: string;
  inviteId: string;
}): Promise<{ invite: VaultCollaboratorInviteRow; token: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data: existing, error: loadErr } = await admin
    .from("vault_collaborator_invites")
    .select(
      "id, project_id, email, role, invited_by, status, accepted_by, accepted_at, expires_at, created_at, updated_at"
    )
    .eq("id", input.inviteId)
    .eq("project_id", input.projectId)
    .eq("status", "pending")
    .maybeSingle();

  if (loadErr) {
    if (isMissingTable(loadErr.message)) {
      throw new Error("Vault invite storage is not configured yet. Apply the latest Supabase migration.");
    }
    throw new Error(loadErr.message);
  }
  if (!existing) throw new Error("Pending invite not found.");

  const row = existing as VaultCollaboratorInviteRow;
  const { token, tokenHash } = mintVaultInviteToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + VAULT_INVITE_TTL_MS).toISOString();

  const { data, error } = await admin
    .from("vault_collaborator_invites")
    .update({
      token_hash: tokenHash,
      expires_at: expiresAt,
      updated_at: now.toISOString(),
    })
    .eq("id", row.id)
    .eq("status", "pending")
    .select(
      "id, project_id, email, role, invited_by, status, accepted_by, accepted_at, expires_at, created_at, updated_at"
    )
    .single();

  if (error) throw new Error(error.message);
  return { invite: data as VaultCollaboratorInviteRow, token };
}

export async function getVaultInviteByToken(
  token: string
): Promise<(VaultCollaboratorInviteRow & { project_title: string }) | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const raw = String(token || "").trim();
  if (!raw) return null;

  const { data, error } = await admin
    .from("vault_collaborator_invites")
    .select(
      "id, project_id, email, role, invited_by, status, accepted_by, accepted_at, expires_at, created_at, updated_at"
    )
    .eq("token_hash", sha256Hex(raw))
    .maybeSingle();

  if (error || !data) {
    if (error && isMissingTable(error.message)) return null;
    return null;
  }

  const row = data as VaultCollaboratorInviteRow;
  if (row.status === "pending" && new Date(row.expires_at).getTime() < Date.now()) {
    await admin
      .from("vault_collaborator_invites")
      .update({ status: "expired", updated_at: new Date().toISOString() })
      .eq("id", row.id);
    return { ...row, status: "expired", project_title: "Vault" };
  }

  const { data: project } = await admin
    .from("projects")
    .select("title")
    .eq("id", row.project_id)
    .maybeSingle();

  return {
    ...row,
    project_title: String((project as { title?: string } | null)?.title || "Vault"),
  };
}

export async function upsertProjectCollaborator(input: {
  projectId: string;
  userId: string;
  role: VaultCollabRole;
  invitedBy: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { error } = await admin.from("project_collaborators").upsert(
    {
      id: crypto.randomUUID(),
      project_id: input.projectId,
      user_id: input.userId,
      role: input.role,
      invited_by: input.invitedBy,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "project_id,user_id", ignoreDuplicates: false }
  );
  if (error) throw new Error(error.message);
}

/** Build the invitee cold-start package (vault link + paths for Desk/Echo/GOS/Time Machine). */
export async function buildVaultFirstClonePackage(input: {
  projectId: string;
  role: VaultCollabRole | "owner";
  userId?: string | null;
  email?: string | null;
  actorHandle?: string | null;
}): Promise<VaultFirstClonePackage> {
  const admin = createSupabaseServiceRoleClient();
  let title = "Vault";
  let vaultId: string | null = null;
  if (admin) {
    const { data: project } = await admin
      .from("projects")
      .select("title")
      .eq("id", input.projectId)
      .maybeSingle();
    if (project?.title) title = String(project.title);

    // Owners-only RLS on ooo_vault_links. Use service role for invitee cold-start.
    const { data: link } = await admin
      .from("ooo_vault_links")
      .select("vault_id")
      .eq("esi_project_id", input.projectId)
      .maybeSingle();
    if (link?.vault_id) vaultId = String(link.vault_id);
  } else {
    const link = await getVaultLinkByProjectId(input.projectId).catch(() => null);
    vaultId = link?.vault_id ?? null;
  }

  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  const webProject = `/projects/${input.projectId}`;
  const webTimeMachine = `/projects/${input.projectId}`;
  const handle = actorHandleFromIdentity({
    actorHandle: input.actorHandle,
    email: input.email,
    userId: input.userId,
  });
  const lane = resolveWriteLane({
    role: input.role,
    userId: input.userId,
    actorHandle: handle,
    email: input.email,
  });
  const vault_bind = vaultId
    ? buildVaultBindPayload({
        vaultId,
        esiProjectId: input.projectId,
        membershipRole: input.role,
        workingBranch: lane.branchName,
        timelineId: lane.timelineId,
        actorHandle: handle,
      })
    : null;

  return {
    project_id: input.projectId,
    title,
    role: input.role,
    vault_id: vaultId,
    esi_project_url: `${base}${webProject}`,
    vault_bind,
    working_branch: lane.branchName,
    open_paths: {
      web_project: webProject,
      web_time_machine: webTimeMachine,
    },
    tips: {
      desk: "Refresh Desk vaults. This vault now appears in your list with shared access.",
      echo: vaultId
        ? "Download the sheet plus the .ooo.json beside it, then Connect in Doud. Your work lands on your branch."
        : "Ask the owner to Connect this vault on Esi so CAD history and Doud grants attach.",
      gos: vaultId
        ? "Pull or clone this vault_id for GOS tip history. Zip/Seal follow your collaborator role."
        : "GOS tip history attaches once the vault is linked to Echo Core.",
    },
  };
}

export async function acceptVaultInvite(input: {
  token: string;
  userId: string;
  userEmail: string | null | undefined;
}): Promise<{ invite: VaultCollaboratorInviteRow; first_clone: VaultFirstClonePackage }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const invite = await getVaultInviteByToken(input.token);
  if (!invite) throw new Error("Invite not found.");
  if (invite.status === "accepted") {
    const first_clone = await buildVaultFirstClonePackage({
      projectId: invite.project_id,
      role: invite.role,
      userId: input.userId,
      email: input.userEmail,
    });
    return { invite, first_clone };
  }
  if (invite.status === "expired" || new Date(invite.expires_at).getTime() < Date.now()) {
    throw new Error("This invite has expired.");
  }
  if (invite.status !== "pending") throw new Error("This invite is no longer valid.");

  const userEmail = normalizeInviteEmail(input.userEmail || "");
  if (!userEmail || userEmail !== normalizeInviteEmail(invite.email)) {
    throw new Error(`Sign in as ${invite.email} to accept this invite.`);
  }

  await upsertProjectCollaborator({
    projectId: invite.project_id,
    userId: input.userId,
    role: invite.role,
    invitedBy: invite.invited_by,
  });

  const nowIso = new Date().toISOString();
  const { data, error } = await admin
    .from("vault_collaborator_invites")
    .update({
      status: "accepted",
      accepted_by: input.userId,
      accepted_at: nowIso,
      updated_at: nowIso,
    })
    .eq("id", invite.id)
    .eq("status", "pending")
    .select(
      "id, project_id, email, role, invited_by, status, accepted_by, accepted_at, expires_at, created_at, updated_at"
    )
    .maybeSingle();

  if (error) throw new Error(error.message);

  const accepted = (data as VaultCollaboratorInviteRow | null) ?? {
    ...invite,
    status: "accepted" as const,
    accepted_by: input.userId,
    accepted_at: nowIso,
  };

  const first_clone = await buildVaultFirstClonePackage({
    projectId: invite.project_id,
    role: invite.role,
    userId: input.userId,
    email: input.userEmail,
  });

  return { invite: accepted, first_clone };
}
