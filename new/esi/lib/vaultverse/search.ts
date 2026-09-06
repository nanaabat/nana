import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { searchExploreProfiles } from "@/lib/db/profiles";
import { attachVaultViewcardCovers } from "@/lib/chronicle/vault-viewcard";
import type { PublicProjectSummary } from "@/lib/portfolio/build-public-feed";

export type VaultverseUserHit = {
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  tagline: string;
};

export type VaultverseVaultHit = PublicProjectSummary & {
  owner_handle: string;
  owner_display_name?: string | null;
};

/** Search Vaultverse: people + public vault titles / owner handles. */
export async function searchVaultverse(query: string, limit = 24): Promise<{
  users: VaultverseUserHit[];
  vaults: VaultverseVaultHit[];
}> {
  const q = query.replace(/^@+/, "").trim();
  if (q.length < 1) return { users: [], vaults: [] };

  const usersRaw = await searchExploreProfiles(q, 12);
  const users: VaultverseUserHit[] = usersRaw.map((u) => ({
    userId: u.user_id,
    handle: u.handle,
    displayName: u.display_name,
    avatarUrl: u.avatar_url,
    tagline: u.tagline,
  }));

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { users, vaults: [] };

  const safe = q.replace(/[%_,]/g, "").slice(0, 40);
  const take = Math.min(Math.max(limit, 1), 40);

  const { data, error } = await admin
    .from("projects")
    .select(
      "id, title, slug, state_count, last_state_at, visibility, fork_parent_id, fork_count, cover_preview_url, cover_media_kind, cover_mime, owner_slug",
    )
    .eq("visibility", "public")
    .or(`title.ilike.%${safe}%,slug.ilike.%${safe}%,owner_slug.ilike.%${safe}%`)
    .order("public_page_visits", { ascending: false })
    .limit(take);

  if (error) {
    // Older schemas may lack cover or public_page_visits ordering.
    const fallback = await admin
      .from("projects")
      .select("id, title, slug, state_count, last_state_at, visibility, fork_parent_id, owner_slug")
      .eq("visibility", "public")
      .or(`title.ilike.%${safe}%,slug.ilike.%${safe}%,owner_slug.ilike.%${safe}%`)
      .order("updated_at", { ascending: false })
      .limit(take);
    if (fallback.error || !fallback.data?.length) return { users, vaults: [] };
    const mapped = fallback.data.map((row) => mapVaultRow(row as Record<string, unknown>));
    const withCovers = await attachVaultViewcardCovers(mapped);
    return { users, vaults: withCovers };
  }

  const mapped = (data ?? []).map((row) => mapVaultRow(row as Record<string, unknown>));
  const withCovers = await attachVaultViewcardCovers(mapped);
  return { users, vaults: withCovers };
}

/** Trending public vaults for Vaultverse pills. */
export async function listTrendingPublicVaults(limit = 24): Promise<VaultverseVaultHit[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const take = Math.min(Math.max(limit, 1), 48);
  const primary = await admin
    .from("projects")
    .select(
      "id, title, slug, state_count, last_state_at, visibility, fork_parent_id, fork_count, cover_preview_url, cover_media_kind, cover_mime, owner_slug",
    )
    .eq("visibility", "public")
    .order("public_page_visits", { ascending: false })
    .limit(take);

  const rows =
    primary.error || !primary.data?.length
      ? (
          await admin
            .from("projects")
            .select(
              "id, title, slug, state_count, last_state_at, visibility, fork_parent_id, owner_slug",
            )
            .eq("visibility", "public")
            .order("updated_at", { ascending: false })
            .limit(take)
        ).data
      : primary.data;

  const mapped = (rows ?? []).map((row) => mapVaultRow(row as Record<string, unknown>));
  return attachVaultViewcardCovers(mapped);
}

/** Daily Verse: public vault stills ordered by recent Seal / publish activity. */
export async function listVerseDailyPublicVaults(limit = 36): Promise<VaultverseVaultHit[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const take = Math.min(Math.max(limit, 1), 60);
  const primary = await admin
    .from("projects")
    .select(
      "id, title, slug, state_count, last_state_at, visibility, fork_parent_id, fork_count, cover_preview_url, cover_media_kind, cover_mime, owner_slug",
    )
    .eq("visibility", "public")
    .order("last_state_at", { ascending: false })
    .limit(take);

  const rows =
    primary.error || !primary.data?.length
      ? (
          await admin
            .from("projects")
            .select(
              "id, title, slug, state_count, last_state_at, visibility, fork_parent_id, owner_slug, cover_preview_url",
            )
            .eq("visibility", "public")
            .order("updated_at", { ascending: false })
            .limit(take)
        ).data
      : primary.data;

  const mapped = (rows ?? []).map((row) => mapVaultRow(row as Record<string, unknown>));
  return attachVaultViewcardCovers(mapped);
}

function mapVaultRow(row: Record<string, unknown>): VaultverseVaultHit {
  return {
    id: String(row.id),
    title: String(row.title || ""),
    slug: String(row.slug || row.title || ""),
    state_count: Number(row.state_count ?? 0),
    last_state_at: row.last_state_at ? String(row.last_state_at) : null,
    visibility: "public",
    forkParentId: row.fork_parent_id != null ? String(row.fork_parent_id) : null,
    forkCount: row.fork_count != null ? Number(row.fork_count) : 0,
    cover_preview_url:
      row.cover_preview_url != null ? String(row.cover_preview_url).trim() || null : null,
    cover_media_kind:
      row.cover_media_kind === "video"
        ? "video"
        : row.cover_media_kind === "image"
          ? "image"
          : null,
    cover_mime: row.cover_mime != null ? String(row.cover_mime).trim() || null : null,
    owner_handle: String(row.owner_slug || "").replace(/^@/, ""),
  };
}
