/**
 * Load a link-open vault for the username public vault page (`/u/{handle}/{slug}`).
 */

import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getProfileByHandle, getProfileByUserId } from "@/lib/db/profiles";
import { isReservedVaultPathSlug } from "@/lib/projects/public-vault-href";
import type { ForkPackageCredit } from "@/lib/ooo/fork-package";
import type { Visibility } from "@/types/project";

export type PublicVaultPageModel = {
  id: string;
  title: string;
  description: string | null;
  visibility: Visibility;
  slug: string;
  owner_id: string;
  owner_slug: string;
  owner_handle: string;
  fork_parent_id: string | null;
  fork_credit: ForkPackageCredit | null;
  state_count: number;
  cover_media_kind: "image" | "video" | null;
};

function normalizeVisibility(raw: unknown): Visibility | null {
  const v = String(raw || "").trim().toLowerCase();
  if (v === "public" || v === "unlisted" || v === "private") return v;
  return null;
}

function mapVaultRow(
  data: Record<string, unknown>,
  ownerHandle: string
): PublicVaultPageModel | null {
  const visibility = normalizeVisibility(data.visibility);
  if (visibility !== "public" && visibility !== "unlisted") return null;

  const credit =
    data.fork_credit != null && typeof data.fork_credit === "object"
      ? (data.fork_credit as ForkPackageCredit)
      : null;

  const slug = String(data.slug || "").trim().toLowerCase();
  if (!slug) return null;

  return {
    id: String(data.id),
    title: String(data.title || "Vault"),
    description: data.description != null ? String(data.description) : null,
    visibility,
    slug,
    owner_id: String(data.owner_id),
    owner_slug: String(data.owner_slug || ownerHandle),
    owner_handle: ownerHandle,
    fork_parent_id: data.fork_parent_id != null ? String(data.fork_parent_id) : null,
    fork_credit: credit,
    state_count: Number(data.state_count ?? 0),
    cover_media_kind: data.cover_media_kind === "video" ? "video" : "image",
  };
}

const VAULT_SELECT =
  "id, title, description, visibility, slug, owner_id, owner_slug, fork_parent_id, fork_credit, state_count, cover_media_kind";

/**
 * Canonical lookup: live profile handle + vault slug.
 * Opens public and unlisted (link holders). Private never.
 */
export async function getPublicVaultPageByHandleSlug(
  handle: string,
  slug: string
): Promise<PublicVaultPageModel | null> {
  const wantHandle = String(handle || "")
    .trim()
    .replace(/^@/, "")
    .toLowerCase();
  const wantSlug = String(slug || "")
    .trim()
    .toLowerCase();
  if (!wantHandle || !wantSlug || isReservedVaultPathSlug(wantSlug)) return null;

  const profile = await getProfileByHandle(wantHandle);
  if (!profile) return null;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data, error } = await admin
    .from("projects")
    .select(VAULT_SELECT)
    .eq("owner_id", profile.user_id)
    .eq("slug", wantSlug)
    .maybeSingle();

  if (error || !data) return null;
  return mapVaultRow(data as Record<string, unknown>, profile.handle);
}

/**
 * Legacy lookup by vault id + expected handle (for `/u/{handle}/vaults/{id}` redirects).
 */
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

  const { data, error } = await admin.from("projects").select(VAULT_SELECT).eq("id", id).maybeSingle();

  if (error || !data) return null;

  const profile = await getProfileByUserId(String(data.owner_id));
  const ownerHandle = String(profile?.handle || data.owner_slug || "").trim();
  if (!ownerHandle || ownerHandle.toLowerCase() !== wantHandle) return null;

  return mapVaultRow(data as Record<string, unknown>, ownerHandle);
}

