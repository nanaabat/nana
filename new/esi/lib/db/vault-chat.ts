import { createSupabaseServerClient } from "@/lib/db/server";
import { getProjectRole } from "@/lib/db/project-access";
import { resolveVaultOwnerPlan } from "@/lib/billing/resolve-vault-owner-plan";
import { canUseVaultCollaboration, vaultCollaborationLimitMessage } from "@/lib/billing/plan-gates";
import { planLimits } from "@/lib/constants/plans";
import { canUseVaultChat } from "@/lib/projects/vault-membership";
import type { User } from "@supabase/supabase-js";

const SELECT =
  "id, project_id, author_id, author_display_name, body, created_at";

export type VaultChatMessage = {
  id: string;
  project_id: string;
  author_id: string;
  author_display_name: string;
  body: string;
  created_at: string;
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
    body: String(row.body ?? ""),
    created_at: String(row.created_at),
  };
}

async function assertVaultChatAllowed(
  projectId: string,
  user: User
): Promise<{ role: string }> {
  const role = await getProjectRole(projectId, user.id);
  if (!canUseVaultChat(role)) {
    throw Object.assign(new Error("Project not found"), { status: 404 });
  }

  const supabase = await createSupabaseServerClient();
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
  if (!canUseVaultCollaboration(ownerPlan)) {
    throw Object.assign(new Error(vaultCollaborationLimitMessage(ownerPlan)), {
      status: 403,
      mist: { max_collaborators: planLimits[ownerPlan].maxCollaborators },
    });
  }

  return { role };
}

export async function listVaultChatMessages(
  projectId: string,
  user: User,
  limit = 80
): Promise<VaultChatMessage[]> {
  await assertVaultChatAllowed(projectId, user);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("vault_chat_messages")
    .select(SELECT)
    .eq("project_id", projectId)
    .order("created_at", { ascending: true })
    .limit(Math.min(Math.max(limit, 1), 200));

  if (error) {
    const msg = String(error.message || "");
    if (/vault_chat_messages|relation .* does not exist|schema cache|PGRST/i.test(msg)) {
      throw Object.assign(
        new Error("Vault team chat is not available on this deployment yet."),
        { status: 503 }
      );
    }
    throw new Error(`Failed to list vault chat: ${msg}`);
  }

  return ((data ?? []) as Record<string, unknown>[]).map(normalizeRow);
}

export async function createVaultChatMessage(
  projectId: string,
  user: User,
  input: { body: string }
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

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("vault_chat_messages")
    .insert({
      project_id: projectId,
      author_id: user.id,
      author_display_name: displayNameForUser(user),
      body,
    })
    .select(SELECT)
    .single();

  if (error || !data) {
    const msg = String(error?.message || "Failed to send message");
    if (/vault_chat_messages|relation .* does not exist|schema cache|PGRST/i.test(msg)) {
      throw Object.assign(
        new Error("Vault team chat is not available on this deployment yet."),
        { status: 503 }
      );
    }
    throw new Error(msg);
  }

  return normalizeRow(data as Record<string, unknown>);
}
