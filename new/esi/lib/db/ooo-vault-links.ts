import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { syncMomentsToChronicle } from "@/lib/db/ooo-chronicle-bridge";
import { createProject } from "@/lib/db/projects";
import { defaultVaultTitle } from "@/lib/ooo/default-vault-title";
import { env } from "@/config/env";
import type { OooVaultLink } from "@/types/ooo-moment";
import type { User } from "@supabase/supabase-js";

function projectUrl(projectId: string): string {
  return `${env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "")}/projects/${projectId}`;
}

export async function getVaultLinkByVaultId(vaultId: string): Promise<OooVaultLink | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ooo_vault_links")
    .select("vault_id, esi_project_id, owner_id, fork_parent_vault_id")
    .eq("vault_id", vaultId)
    .maybeSingle();

  if (error || !data) return null;
  return {
    vault_id: String(data.vault_id),
    esi_project_id: String(data.esi_project_id),
    owner_id: String(data.owner_id),
    esi_project_url: projectUrl(String(data.esi_project_id)),
    fork_parent_vault_id: data.fork_parent_vault_id as string | null,
  };
}

function mapVaultLinkRow(data: Record<string, unknown>): OooVaultLink {
  return {
    vault_id: String(data.vault_id),
    esi_project_id: String(data.esi_project_id),
    owner_id: String(data.owner_id),
    esi_project_url: projectUrl(String(data.esi_project_id)),
    fork_parent_vault_id: (data.fork_parent_vault_id as string | null) ?? null,
  };
}

export async function getVaultLinkByProjectId(projectId: string): Promise<OooVaultLink | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ooo_vault_links")
    .select("vault_id, esi_project_id, owner_id, fork_parent_vault_id")
    .eq("esi_project_id", projectId)
    .maybeSingle();

  if (error || !data) return null;
  return mapVaultLinkRow(data as Record<string, unknown>);
}

/** Service-role lookup for server-side chronicle backfill (no cookie session required). */
export async function getVaultLinkByProjectIdServiceRole(
  projectId: string,
): Promise<OooVaultLink | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data, error } = await admin
    .from("ooo_vault_links")
    .select("vault_id, esi_project_id, owner_id, fork_parent_vault_id")
    .eq("esi_project_id", projectId)
    .maybeSingle();

  if (error || !data) return null;
  return mapVaultLinkRow(data as Record<string, unknown>);
}

export async function listVaultLinksForUser(userId: string): Promise<OooVaultLink[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ooo_vault_links")
    .select("vault_id, esi_project_id, owner_id, fork_parent_vault_id")
    .eq("owner_id", userId);

  if (error || !data) return [];
  return data.map((row) => ({
    vault_id: String(row.vault_id),
    esi_project_id: String(row.esi_project_id),
    owner_id: String(row.owner_id),
    esi_project_url: projectUrl(String(row.esi_project_id)),
    fork_parent_vault_id: row.fork_parent_vault_id as string | null,
  }));
}

/** Push Rhino filename stem to the linked Esi project title (skip empty / placeholder names). */
export async function syncVaultProjectTitle(
  userId: string,
  projectId: string,
  title?: string | null,
): Promise<void> {
  const next = defaultVaultTitle(title);
  if (!next || next === "Untitled vault") return;

  const admin = createSupabaseServiceRoleClient();
  const client = admin ?? (await createSupabaseServerClient());

  const { error } = await client
    .from("projects")
    .update({ title: next, updated_at: new Date().toISOString() })
    .eq("id", projectId)
    .eq("owner_id", userId);

  if (error) throw new Error(error.message);
}

/** Repair vault ↔ project link when Rhino posts history to an Esi project id directly. */
export async function ensureVaultLinkForProject(
  userId: string,
  vaultId: string,
  esiProjectId: string,
): Promise<void> {
  const vault = vaultId.trim();
  const projectId = esiProjectId.trim();
  if (!vault || !projectId) return;

  const existing = await getVaultLinkByVaultId(vault);
  if (existing) {
    if (existing.esi_project_id !== projectId) {
      throw new Error("Vault is linked to a different Esi project");
    }
    return;
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { error } = await admin.from("ooo_vault_links").insert({
    vault_id: vault,
    esi_project_id: projectId,
    owner_id: userId,
    fork_parent_vault_id: null,
  });
  if (error && !/duplicate|unique/i.test(error.message)) throw new Error(error.message);
}

/** Bind OOO vault to Esi project — creates Esi project on first connect from Rhino. */
export async function linkVaultToEsiProject(
  user: User,
  input: { vault_id: string; title?: string; fork_parent_vault_id?: string | null }
): Promise<OooVaultLink> {
  const vaultId = input.vault_id.trim();
  if (!vaultId) throw new Error("vault_id required");

  const existing = await getVaultLinkByVaultId(vaultId);
  if (existing) {
    if (existing.owner_id !== user.id) throw new Error("Vault linked to another account");
    await syncVaultProjectTitle(user.id, existing.esi_project_id, input.title).catch(() => {});
    return existing;
  }

  const title = defaultVaultTitle(input.title);
  const createdResult = await createProject(user, { title, visibility: "private" });
  if ("limitReached" in createdResult) {
    throw new Error("Project limit reached — upgrade or remove a vault before linking Rhino");
  }
  const created = createdResult.project;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { error } = await admin.from("ooo_vault_links").insert({
    vault_id: vaultId,
    esi_project_id: created.id,
    owner_id: user.id,
    fork_parent_vault_id: input.fork_parent_vault_id ?? null,
  });

  if (error) throw new Error(error.message);

  const { ensureProjectGenesisEvent } = await import("@/lib/db/ooo-chronicle");
  await ensureProjectGenesisEvent(created.id, user.id, title);

  return {
    vault_id: vaultId,
    esi_project_id: created.id,
    owner_id: user.id,
    esi_project_url: projectUrl(created.id),
    fork_parent_vault_id: input.fork_parent_vault_id ?? null,
  };
}
