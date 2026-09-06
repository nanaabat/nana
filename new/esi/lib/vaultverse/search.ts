import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { searchExploreProfiles } from "@/lib/db/profiles";
import { attachVaultViewcardCovers } from "@/lib/chronicle/vault-viewcard";
import { listPublicVaultCollaborators } from "@/lib/db/vault-engagement";
import type { PublicProjectSummary } from "@/lib/portfolio/build-public-feed";
import {
  filterVaultsByWorld,
  normalizeVaultWorld,
  rankVaultsByEngagement,
  type VaultWorldId,
} from "@/lib/projects/vault-engagement";
import { isSubscriptionRowActive } from "@/lib/billing/require-subscription";
import type { PlanSlug } from "@/types/user";
import type { SubscriptionStatus } from "@/types/billing";

export type VaultverseCollaborator = {
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
};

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
  owner_plan?: PlanSlug | string | null;
  star_count?: number;
  share_count?: number;
  trace_count?: number;
  public_page_visits?: number;
  vault_world?: string | null;
  starred_by_me?: boolean;
  collaborators?: VaultverseCollaborator[];
};

const SELECT_ENGAGED =
  "id, title, slug, state_count, last_state_at, updated_at, visibility, fork_parent_id, fork_count, star_count, public_page_visits, share_count, trace_count, vault_world, cover_preview_url, cover_media_kind, cover_mime, owner_slug, owner_id";

const SELECT_BASIC =
  "id, title, slug, state_count, last_state_at, updated_at, visibility, fork_parent_id, fork_count, star_count, public_page_visits, cover_preview_url, owner_slug, owner_id";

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

  const primary = await admin
    .from("projects")
    .select(SELECT_ENGAGED)
    .eq("visibility", "public")
    .or(`title.ilike.%${safe}%,slug.ilike.%${safe}%,owner_slug.ilike.%${safe}%`)
    .limit(Math.min(take * 3, 80));

  let rows: Record<string, unknown>[] | null =
    primary.error || !primary.data?.length
      ? null
      : (primary.data as unknown as Record<string, unknown>[]);
  if (!rows?.length) {
    const fallback = await admin
      .from("projects")
      .select(SELECT_BASIC)
      .eq("visibility", "public")
      .or(`title.ilike.%${safe}%,slug.ilike.%${safe}%,owner_slug.ilike.%${safe}%`)
      .order("updated_at", { ascending: false })
      .limit(take);
    if (fallback.error || !fallback.data?.length) return { users, vaults: [] };
    rows = fallback.data as unknown as Record<string, unknown>[];
  }

  const mapped = rows.map((row) => mapVaultRow(row));
  const ranked = rankVaultsByEngagement(mapped).slice(0, take);
  const withMeta = await enrichVaultHits(ranked);
  return { users, vaults: withMeta };
}

/** Trending public vaults ranked by engagement (optional world filter). */
export async function listTrendingPublicVaults(
  limit = 24,
  world: VaultWorldId | "all" = "all",
): Promise<VaultverseVaultHit[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const take = Math.min(Math.max(limit, 1), 48);
  const primary = await admin
    .from("projects")
    .select(SELECT_ENGAGED)
    .eq("visibility", "public")
    .limit(120);

  let rows: Record<string, unknown>[] | null =
    primary.error || !primary.data?.length
      ? null
      : (primary.data as unknown as Record<string, unknown>[]);
  if (!rows?.length) {
    const fallback = await admin
      .from("projects")
      .select(SELECT_BASIC)
      .eq("visibility", "public")
      .order("updated_at", { ascending: false })
      .limit(take);
    rows = (fallback.data as unknown as Record<string, unknown>[] | null) ?? null;
  }

  const mapped = (rows ?? []).map((row) => mapVaultRow(row));
  const filtered = filterVaultsByWorld(mapped, world);
  const ranked = rankVaultsByEngagement(filtered).slice(0, take);
  return enrichVaultHits(ranked);
}

/** Daily Verse: public vault stills by engagement + recent Seal activity. */
export async function listVerseDailyPublicVaults(limit = 36): Promise<VaultverseVaultHit[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const take = Math.min(Math.max(limit, 1), 60);
  const primary = await admin
    .from("projects")
    .select(SELECT_ENGAGED)
    .eq("visibility", "public")
    .order("last_state_at", { ascending: false })
    .limit(90);

  let rows: Record<string, unknown>[] | null =
    primary.error || !primary.data?.length
      ? null
      : (primary.data as unknown as Record<string, unknown>[]);
  if (!rows?.length) {
    const fallback = await admin
      .from("projects")
      .select(SELECT_BASIC)
      .eq("visibility", "public")
      .order("updated_at", { ascending: false })
      .limit(take);
    rows = (fallback.data as unknown as Record<string, unknown>[] | null) ?? null;
  }

  const mapped = (rows ?? []).map((row) => mapVaultRow(row));
  // Blend recency with engagement: re-rank top recent pool.
  const ranked = rankVaultsByEngagement(mapped).slice(0, take);
  return enrichVaultHits(ranked);
}

async function enrichVaultHits(hits: VaultverseVaultHit[]): Promise<VaultverseVaultHit[]> {
  const withCovers = await attachVaultViewcardCovers(hits);
  const collabMap = await listPublicVaultCollaborators(withCovers.map((v) => v.id));
  const ownerIds = [
    ...new Set(
      withCovers
        .map((v) => String((v as VaultverseVaultHit & { owner_id?: string }).owner_id || ""))
        .filter(Boolean),
    ),
  ];
  const planByOwner = await loadOwnerPlans(ownerIds);
  const displayByHandle = await loadOwnerDisplayNames(
    withCovers.map((v) => v.owner_handle).filter(Boolean),
  );

  return withCovers.map((v) => {
    const ownerId = String((v as VaultverseVaultHit & { owner_id?: string }).owner_id || "");
    return {
      ...v,
      owner_display_name: displayByHandle.get(v.owner_handle) || v.owner_display_name || null,
      owner_plan: planByOwner.get(ownerId) || null,
      collaborators: collabMap.get(v.id) ?? [],
    };
  });
}

async function loadOwnerDisplayNames(handles: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const list = [...new Set(handles.map((h) => h.replace(/^@/, "").toLowerCase()).filter(Boolean))];
  if (list.length === 0) return out;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;
  const { data } = await admin
    .from("profiles")
    .select("handle, display_name")
    .in("handle", list);
  for (const row of data ?? []) {
    const r = row as { handle?: string; display_name?: string };
    const h = String(r.handle || "")
      .replace(/^@/, "")
      .toLowerCase();
    if (h) out.set(h, String(r.display_name || r.handle || ""));
  }
  // mapVaultRow stores handle without lowercasing; normalize lookup
  const byOriginal = new Map<string, string>();
  for (const h of handles) {
    const key = h.replace(/^@/, "");
    const dn = out.get(key.toLowerCase());
    if (dn) byOriginal.set(key, dn);
  }
  return byOriginal;
}

async function loadOwnerPlans(ownerIds: string[]): Promise<Map<string, PlanSlug | string>> {
  const out = new Map<string, PlanSlug | string>();
  if (ownerIds.length === 0) return out;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;
  const { data } = await admin
    .from("user_subscriptions")
    .select("user_id, product, status, stripe_subscription_id, current_period_end")
    .in("user_id", ownerIds);
  for (const row of data ?? []) {
    const r = row as {
      user_id: string;
      product?: string | null;
      status?: string | null;
      stripe_subscription_id?: string | null;
      current_period_end?: string | null;
    };
    if (
      !isSubscriptionRowActive({
        status: (r.status || "canceled") as SubscriptionStatus,
        stripe_subscription_id: r.stripe_subscription_id ?? null,
        current_period_end: r.current_period_end ?? null,
      })
    ) {
      continue;
    }
    const product = String(r.product || "plus").toLowerCase();
    out.set(String(r.user_id), product);
  }
  return out;
}

function mapVaultRow(row: Record<string, unknown>): VaultverseVaultHit & { owner_id?: string } {
  return {
    id: String(row.id),
    title: String(row.title || ""),
    slug: String(row.slug || row.title || ""),
    state_count: Number(row.state_count ?? 0),
    last_state_at: row.last_state_at ? String(row.last_state_at) : null,
    visibility: "public",
    forkParentId: row.fork_parent_id != null ? String(row.fork_parent_id) : null,
    forkCount: row.fork_count != null ? Number(row.fork_count) : 0,
    fork_count: row.fork_count != null ? Number(row.fork_count) : 0,
    star_count: row.star_count != null ? Number(row.star_count) : 0,
    share_count: row.share_count != null ? Number(row.share_count) : 0,
    trace_count: row.trace_count != null ? Number(row.trace_count) : 0,
    public_page_visits: row.public_page_visits != null ? Number(row.public_page_visits) : 0,
    vault_world: normalizeVaultWorld(row.vault_world != null ? String(row.vault_world) : null),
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
    owner_id: row.owner_id != null ? String(row.owner_id) : undefined,
  };
}
