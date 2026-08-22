/**
 * Load a public vault for the username public vault page.
 */

import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getProfileByUserId } from "@/lib/db/profiles";
import type { ForkPackageCredit } from "@/lib/ooo/fork-package";
import type { Visibility } from "@/types/project";

export type PublicVaultPageModel = {
  id: string;
  title: string;
  description: string | null;
  visibility: Visibility;
  owner_id: string;
  owner_slug: string;
  owner_handle: string;
  fork_parent_id: string | null;
  fork_credit: ForkPackageCredit | null;
  state_count: number;
};

export async function getPublicVaultPageModel(
  vaultId: string,
  expectedHandle: string
): Promise<PublicVaultPageModel | null> {
  const id = String(vaultId || "").trim();
  const wantHandle = String(expectedHandle || "")
    .trim()
    .replace(/^@/, "")
    .toLowerCase();
  if (!id || !wantHandle) return null;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data, error } = await admin
    .from("projects")
    .select(
      "id, title, description, visibility, owner_id, owner_slug, fork_parent_id, fork_credit, state_count"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  if (String(data.visibility || "") !== "public") return null;

  const profile = await getProfileByUserId(String(data.owner_id));
  const ownerHandle = String(profile?.handle || data.owner_slug || "").trim();
  if (!ownerHandle || ownerHandle.toLowerCase() !== wantHandle) return null;

  const credit =
    data.fork_credit != null && typeof data.fork_credit === "object"
      ? (data.fork_credit as ForkPackageCredit)
      : null;

  return {
    id: String(data.id),
    title: String(data.title || "Vault"),
    description: data.description != null ? String(data.description) : null,
    visibility: "public",
    owner_id: String(data.owner_id),
    owner_slug: String(data.owner_slug || ownerHandle),
    owner_handle: ownerHandle,
    fork_parent_id: data.fork_parent_id != null ? String(data.fork_parent_id) : null,
    fork_credit: credit,
    state_count: Number(data.state_count ?? 0),
  };
}
