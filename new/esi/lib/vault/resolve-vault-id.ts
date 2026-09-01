/**
 * Resolve canonical vault_id (proj_*) for a web project UUID.
 * @see docs/vault-core-model.md
 */

import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { mintOooVaultId } from "@/lib/ooo/vault-bind";

export type VaultIdentity = {
  project_id: string;
  canonical_vault_id: string;
};

function rowVaultId(row: {
  canonical_vault_id?: string | null;
  vault_id?: string | null;
}): string | null {
  const fromProject = String(row.canonical_vault_id || "").trim();
  if (fromProject) return fromProject;
  const fromLink = String(row.vault_id || "").trim();
  return fromLink || null;
}

/** Read canonical vault_id; null when project missing or not linked yet. */
export async function getCanonicalVaultId(projectId: string): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  const client = admin ?? (await createSupabaseServerClient());

  const { data: project } = await client
    .from("projects")
    .select("id, canonical_vault_id")
    .eq("id", projectId)
    .maybeSingle();

  if (!project) return null;
  const direct = rowVaultId(project as { canonical_vault_id?: string | null });
  if (direct) return direct;

  const { data: link } = await client
    .from("ooo_vault_links")
    .select("vault_id")
    .eq("esi_project_id", projectId)
    .maybeSingle();

  return link ? rowVaultId({ vault_id: String(link.vault_id) }) : null;
}

/** Require canonical vault_id or throw. */
export async function requireCanonicalVaultId(projectId: string): Promise<string> {
  const id = await getCanonicalVaultId(projectId);
  if (!id) throw new Error("Vault has no canonical vault_id yet. Link OooConnect or retry.");
  return id;
}

/**
 * Ensure every project has canonical vault_id + ooo_vault_links row.
 * Called on web project create and when backfilling legacy rows.
 */
export async function ensureCanonicalVaultLink(input: {
  projectId: string;
  ownerId: string;
  vaultId?: string | null;
  forkParentVaultId?: string | null;
}): Promise<VaultIdentity> {
  const existing = await getCanonicalVaultId(input.projectId);
  if (existing) {
    return { project_id: input.projectId, canonical_vault_id: existing };
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const vaultId = String(input.vaultId || "").trim() || mintOooVaultId();

  const { error: linkErr } = await admin.from("ooo_vault_links").upsert(
    {
      vault_id: vaultId,
      esi_project_id: input.projectId,
      owner_id: input.ownerId,
      fork_parent_vault_id: input.forkParentVaultId ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "vault_id" }
  );

  if (linkErr) throw new Error(linkErr.message);

  const { error: projErr } = await admin
    .from("projects")
    .update({ canonical_vault_id: vaultId, updated_at: new Date().toISOString() })
    .eq("id", input.projectId);

  if (projErr) throw new Error(projErr.message);

  return { project_id: input.projectId, canonical_vault_id: vaultId };
}
