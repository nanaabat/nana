import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getProjectRole } from "@/lib/db/project-access";
import { resolveVaultOwnerPlan } from "@/lib/billing/resolve-vault-owner-plan";
import { canUseVaultCollaboration, vaultCollaborationLimitMessage } from "@/lib/billing/plan-gates";
import { planLimits } from "@/lib/constants/plans";
import { cleanChainDisplayName } from "@/lib/projects/chain-display-name";
import { canUseVaultChat } from "@/lib/projects/vault-membership";
import { vaultChainThreadId } from "@/lib/projects/line";
import { decryptDmBody, decryptDmBodyForPreview, encryptDmBody } from "@/lib/chat/dm-crypto";
import type { User } from "@supabase/supabase-js";

const SELECT =
  "id, project_id, author_id, author_display_name, body, created_at";

export type VaultChatMessage = {
  id: string;
  project_id: string;
  author_id: string;
  author_display_name: string;
  author_handle?: string;
  author_avatar_url?: string | null;
  body: string;
  created_at: string;
};

export type VaultChainSummary = {
  id: string;
  kind: "vault";
  projectId: string;
  peerHandle: string;
  peerDisplayName: string;
  updatedAt: string;
  lastBody?: string;
  lastAt?: string;
};

function displayNameForUser(user: User) {
  const metadata = user.user_metadata as Record<string, unknown> | undefined;
  return (
    (typeof metadata?.name === "string" && metadata.name) ||
    (typeof metadata?.full_name === "string" && metadata.full_name) ||
    user.email ||
    "Account"
  );
}

function normalizeRow(row: Record<string, unknown>): VaultChatMessage {
  return {
    id: String(row.id),
    project_id: String(row.project_id),
    author_id: String(row.author_id),
    author_display_name: String(row.author_display_name ?? ""),
    author_handle:
      typeof row.author_handle === "string" && row.author_handle.trim()
        ? row.author_handle.trim()
        : undefined,
    author_avatar_url:
      row.author_avatar_url != null ? String(row.author_avatar_url) : undefined,
    body: decryptDmBody(String(row.body ?? "")),
    created_at: String(row.created_at),
  };
}

async function attachAuthorProfiles(messages: VaultChatMessage[]): Promise<VaultChatMessage[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || messages.length === 0) return messages;
  const authorIds = [...new Set(messages.map((m) => m.author_id).filter(Boolean))];
  if (!authorIds.length) return messages;
  const { data } = await admin
    .from("esi_profiles")
    .select("user_id, handle, display_name, avatar_url")
    .in("user_id", authorIds);
  const byId = new Map(
    (data ?? []).map((row) => [
      String((row as { user_id?: string }).user_id),
      {
        handle: String((row as { handle?: string }).handle ?? ""),
        displayName: String(
          (row as { display_name?: string }).display_name ??
            (row as { handle?: string }).handle ??
            "",
        ),
        avatarUrl:
          (row as { avatar_url?: string | null }).avatar_url != null
            ? String((row as { avatar_url: string }).avatar_url)
            : null,
      },
    ]),
  );
  return messages.map((message) => {
    const profile = byId.get(message.author_id);
    if (!profile) return message;
    return {
      ...message,
      author_display_name: profile.displayName || message.author_display_name,
      author_handle: profile.handle || message.author_handle,
      author_avatar_url: profile.avatarUrl ?? message.author_avatar_url ?? null,
    };
  });
}

function missingTable(message: string): boolean {
  return /vault_chat_messages|relation .* does not exist|schema cache|PGRST/i.test(message);
}

async function vaultChatClient() {
  const admin = createSupabaseServiceRoleClient();
  if (admin) return admin;
  return createSupabaseServerClient();
}

async function listMemberIds(projectId: string): Promise<string[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data: project } = await admin
    .from("projects")
    .select("owner_id")
    .eq("id", projectId)
    .maybeSingle();
  const ownerId = String((project as { owner_id?: string } | null)?.owner_id || "").trim();
  const ids = new Set<string>();
  if (ownerId) ids.add(ownerId);
  const { data: collab } = await admin
    .from("project_collaborators")
    .select("user_id")
    .eq("project_id", projectId);
  for (const row of collab ?? []) {
    const id = String((row as { user_id?: string }).user_id || "").trim();
    if (id) ids.add(id);
  }
  return [...ids];
}

async function assertVaultChatAllowed(
  projectId: string,
  user: User
): Promise<{ role: string }> {
  let role = await getProjectRole(projectId, user.id);
  if (!canUseVaultChat(role)) {
    const members = await listMemberIds(projectId);
    if (!members.includes(user.id)) {
      throw Object.assign(new Error("Project not found"), { status: 404 });
    }
    role = "contributor";
  }

  const supabase = await vaultChatClient();
  const { data: project, error } = await supabase
    .from("projects")
    .select("owner_id")
    .eq("id", projectId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!project?.owner_id) {
    throw Object.assign(new Error("Project not found"), { status: 404 });
  }

  const ownerId = String(project.owner_id);
  const ownerPlan = await resolveVaultOwnerPlan(ownerId, user);
  if (!canUseVaultCollaboration(ownerPlan) && user.id !== ownerId) {
    throw Object.assign(new Error(vaultCollaborationLimitMessage(ownerPlan)), {
      status: 403,
      mist: { max_collaborators: planLimits[ownerPlan].maxCollaborators },
    });
  }

  return { role };
}

function notifyVaultChainMessage(input: {
  projectId: string;
  actorId: string;
  messageId: string;
}): void {
  void (async () => {
    try {
      const members = await listMemberIds(input.projectId);
      const recipients = members.filter((id) => id && id !== input.actorId);
      if (!recipients.length) return;
      const { notifyEngagementRecipient } = await import("@/lib/social/engagement-notify");
      await Promise.all(
        recipients.map((recipientId) =>
          notifyEngagementRecipient({
            recipientId,
            actorId: input.actorId,
            kind: "message",
            targetId: input.projectId,
            targetKind: "project",
          }).catch(() => null),
        ),
      );
    } catch {
      // Chat send already succeeded.
    }
  })();
}

export async function listVaultChatMessages(
  projectId: string,
  user: User,
  limit = 80
): Promise<VaultChatMessage[]> {
  await assertVaultChatAllowed(projectId, user);
  const supabase = await vaultChatClient();
  const { data, error } = await supabase
    .from("vault_chat_messages")
    .select(SELECT)
    .eq("project_id", projectId)
    .order("created_at", { ascending: true })
    .limit(Math.min(Math.max(limit, 1), 200));

  if (error) {
    const msg = String(error.message || "");
    if (missingTable(msg)) {
      throw Object.assign(
        new Error("Vault team chat is not available on this deployment yet."),
        { status: 503 }
      );
    }
    throw new Error(`Failed to list vault chat: ${msg}`);
  }

  const rows = ((data ?? []) as Record<string, unknown>[]).map(normalizeRow);
  return attachAuthorProfiles(rows);
}

export async function createVaultChatMessage(
  projectId: string,
  user: User,
  input: { body: string; notify?: boolean }
): Promise<VaultChatMessage> {
  await assertVaultChatAllowed(projectId, user);
  const body = String(input.body || "").trim();
  if (!body) {
    throw Object.assign(new Error("Message body is required"), { status: 400 });
  }
  if (body.length > 4000) {
    throw Object.assign(new Error("Message is too long (max 4000 characters)."), {
      status: 400,
    });
  }

  const supabase = await vaultChatClient();
  const storedBody = encryptDmBody(body);
  const { data, error } = await supabase
    .from("vault_chat_messages")
    .insert({
      project_id: projectId,
      author_id: user.id,
      author_display_name: displayNameForUser(user),
      body: storedBody,
    })
    .select(SELECT)
    .single();

  if (error || !data) {
    const msg = String(error?.message || "Failed to send message");
    if (missingTable(msg)) {
      throw Object.assign(
        new Error("Vault team chat is not available on this deployment yet."),
        { status: 503 }
      );
    }
    throw new Error(msg);
  }

  const message = normalizeRow(data as Record<string, unknown>);
  const [enriched] = await attachAuthorProfiles([message]);
  if (input.notify !== false) {
    notifyVaultChainMessage({
      projectId,
      actorId: user.id,
      messageId: enriched.id,
    });
  }
  return enriched;
}

export async function listVaultChainSummariesForUser(userId: string): Promise<VaultChainSummary[]> {
  const uid = String(userId || "").trim();
  if (!uid) return [];
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const ids = new Set<string>();
  const { data: owned } = await admin.from("projects").select("id").eq("owner_id", uid);
  for (const row of owned ?? []) {
    const id = String((row as { id?: string }).id || "").trim();
    if (id) ids.add(id);
  }
  const { data: collab } = await admin
    .from("project_collaborators")
    .select("project_id")
    .eq("user_id", uid);
  for (const row of collab ?? []) {
    const id = String((row as { project_id?: string }).project_id || "").trim();
    if (id) ids.add(id);
  }
  if (!ids.size) return [];

  const idList = [...ids].slice(0, 80);
  const { data: projects, error: projectErr } = await admin
    .from("projects")
    .select("id, title, slug, updated_at")
    .in("id", idList);
  if (projectErr) return [];

  const { data: lastRows } = await admin
    .from("vault_chat_messages")
    .select("project_id, body, created_at")
    .in("project_id", idList)
    .order("created_at", { ascending: false })
    .limit(400);

  const latest = new Map<string, { body: string; created_at: string }>();
  for (const row of lastRows ?? []) {
    const pid = String((row as { project_id?: string }).project_id || "").trim();
    if (!pid || latest.has(pid)) continue;
    latest.set(pid, {
      body: decryptDmBodyForPreview(String((row as { body?: string }).body || "")),
      created_at: String((row as { created_at?: string }).created_at || ""),
    });
  }

  const summaries: VaultChainSummary[] = [];
  for (const row of projects ?? []) {
    const projectId = String((row as { id?: string }).id || "").trim();
    if (!projectId) continue;
    const title = cleanChainDisplayName(
      String((row as { title?: string }).title || "").trim() || "Vault",
      "Vault",
    );
    const slug = String((row as { slug?: string }).slug || "").trim();
    const last = latest.get(projectId);
    const updatedAt =
      last?.created_at || String((row as { updated_at?: string }).updated_at || "") || new Date().toISOString();
    summaries.push({
      id: vaultChainThreadId(projectId),
      kind: "vault",
      projectId,
      peerHandle: slug || "vault",
      peerDisplayName: title,
      updatedAt,
      lastBody: last?.body,
      lastAt: last?.created_at,
    });
  }

  summaries.sort((a, b) => {
    const at = Date.parse(a.lastAt || a.updatedAt) || 0;
    const bt = Date.parse(b.lastAt || b.updatedAt) || 0;
    return bt - at;
  });
  return summaries;
}
