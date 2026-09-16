import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { attachVaultSealSummaries } from "@/lib/db/vault-seal-summary";
import { searchExploreProfiles, getProfilesByUserIds } from "@/lib/db/profiles";
import { attachVaultViewcardCovers } from "@/lib/chronicle/vault-viewcard";
import { listPublicChronicleFrames } from "@/lib/db/public-chronicle";
import { listPublicVaultCollaborators } from "@/lib/db/vault-engagement";
import type { PublicProjectSummary } from "@/lib/portfolio/build-public-feed";
import {
  filterVaultsByWorld,
  normalizeVaultWorld,
  rankVaultsByEngagement,
  rankVaultsByTrending,
  rankVaultsForExplore,
  rankVaultsForSearch,
  type VaultWorldId,
} from "@/lib/projects/vault-engagement";
import { isSubscriptionRowActive } from "@/lib/billing/require-subscription";
import { usersHaveTimeMachineMark } from "@/lib/billing/time-machine-mark";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import {
  buildVerseTripCard,
  diversifyVaultsByOwner,
  normalizeVerseMediaUrl,
  pickVerseTripMedia,
  verseCardId,
  verseFaceFallback,
  type VerseMediaKind,
  type VerseTripPick,
} from "@/lib/vaultverse/verse-feed";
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
  seal_count?: number;
  owner_handle: string;
  owner_display_name?: string | null;
  owner_avatar_url?: string | null;
  owner_plan?: PlanSlug | string | null;
  star_count?: number;
  share_count?: number;
  trace_count?: number;
  public_page_visits?: number;
  vault_world?: string | null;
  starred_by_me?: boolean;
  collaborators?: VaultverseCollaborator[];
  /** Present when row is enriched from projects.owner_id. */
  owner_id?: string;
  updated_at?: string | null;
};

/** One Verse card: primary design still + side Moments/Seals. */
export type VerseFeedPost = {
  id: string;
  projectId: string;
  title: string;
  slug: string;
  owner_handle: string;
  owner_display_name?: string | null;
  owner_avatar_url?: string | null;
  owner_plan?: PlanSlug | string | null;
  /** Primary (main) still. */
  mediaKind: VerseMediaKind;
  mediaUrl: string;
  mediaMediaKind: "image" | "video";
  recordId: string | null;
  stateId: string | null;
  createdAt: string;
  label: string;
  /** Side Moments / Seals (trip content, not face-only). */
  sides: VerseTripPick[];
  star_count?: number;
  fork_count?: number;
  trace_count?: number;
  share_count?: number;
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

  const safe = q.replace(/[%_,()."\\]/g, "").slice(0, 40);
  if (!safe.trim()) return { users, vaults: [] };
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
  const ranked = rankVaultsForSearch(mapped, q).slice(0, take);
  const withMeta = await enrichVaultHits(ranked);
  return { users, vaults: withMeta };
}

/** Trending public vaults ranked by engagement velocity (optional world filter). */
export async function listTrendingPublicVaults(
  limit = 48,
  world: VaultWorldId | "all" = "all",
  mode: "trending" | "explore" | "pills" = "trending",
): Promise<VaultverseVaultHit[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const take = Math.min(Math.max(limit, 1), 72);
  const primary = await admin
    .from("projects")
    .select(SELECT_ENGAGED)
    .eq("visibility", "public")
    .order("updated_at", { ascending: false })
    .limit(160);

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
  const ordered =
    mode === "explore"
      ? diversifyVaultsByOwner(rankVaultsForExplore(filtered), take, 2)
      : mode === "pills"
        ? diversifyVaultsByOwner(rankVaultsByEngagement(filtered.filter(v => Boolean(v.cover_preview_url))), take, 2)
        : diversifyVaultsByOwner(rankVaultsByTrending(filtered), take, 5);
  const ranked = ordered.slice(0, take);
  return enrichVaultHits(ranked);
}

/** Daily Verse: public vault stills by engagement + recent Seal activity. */
export async function listVerseDailyPublicVaults(limit = 48, offset = 0): Promise<VaultverseVaultHit[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const take = Math.min(Math.max(limit, 1), 80);
  const primary = await admin
    .from("projects")
    .select(SELECT_ENGAGED)
    .eq("visibility", "public")
    .order("updated_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + take - 1);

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
      .order("id", { ascending: false })
      .range(offset, offset + take - 1);
    rows = (fallback.data as unknown as Record<string, unknown>[] | null) ?? null;
  }

  const mapped = (rows ?? []).map((row) => mapVaultRow(row));
  // Blend recency with engagement, then spread across owners so one user cannot fill Verse.
  const ranked = mapped;
  return enrichVaultHits(ranked);
}

/**
 * Verse feed posts: Seal + Moment trip stills from public vault chronicles.
 * Falls back to vault face only when a vault has no trip media yet.
 */
export async function listVerseFeedPosts(
  limit = 48,
  viewerUserId?: string | null,
  offset = 0,
): Promise<VerseFeedPost[]> {
  const vaultPool = await listVerseDailyPublicVaults(limit, offset);
  if (vaultPool.length === 0) return [];

  const perVault: VerseFeedPost[][] = new Array(vaultPool.length);
  const CONCURRENCY = 4;
  let cursor = 0;

  async function worker() {
    while (cursor < vaultPool.length) {
      const i = cursor++;
      const vault = vaultPool[i];
      if (!vault) {
        perVault[i] = [];
        continue;
      }
      const picks = pickVerseTripMedia(await listPublicChronicleFrames(vault.id, 28), {
        maxPerVault: 5,
        maxMomentsPerSeal: 2,
      });
      const face = verseFaceFallback({
        coverUrl: vault.cover_preview_url,
        coverMediaKind: vault.cover_media_kind,
        updatedAt: vault.last_state_at,
      });
      const placeholder: VerseTripPick = {
        mediaKind: "face",
        mediaUrl: "",
        mediaMediaKind: "image",
        recordId: null,
        stateId: null,
        createdAt: String(vault.last_state_at || new Date().toISOString()),
        label: vault.title || "Vault",
      };
      const card = buildVerseTripCard(picks, face) ?? { primary: placeholder, sides: [] };
      const { primary, sides } = card;
      const primaryUrl = normalizeVerseMediaUrl(primary.mediaUrl) ?? primary.mediaUrl;
      perVault[i] = [
        {
          id: verseCardId(vault.id, primary),
          projectId: vault.id,
          title: vault.title,
          slug: vault.slug,
          owner_handle: vault.owner_handle,
          owner_display_name: vault.owner_display_name,
          owner_avatar_url: sanitizeAvatarUrl(vault.owner_avatar_url) ?? vault.owner_avatar_url ?? null,
          owner_plan: vault.owner_plan,
          mediaKind: primary.mediaKind,
          mediaUrl: primaryUrl,
          mediaMediaKind: primary.mediaMediaKind,
          recordId: primary.recordId,
          stateId: primary.stateId,
          createdAt: primary.createdAt,
          label: primary.label,
          sides: sides
            .map((s) => {
              const url = normalizeVerseMediaUrl(s.mediaUrl) ?? s.mediaUrl;
              return url ? { ...s, mediaUrl: url } : null;
            })
            .filter((s): s is VerseTripPick => Boolean(s)),
          star_count: vault.star_count,
          fork_count: vault.fork_count ?? vault.forkCount,
          trace_count: vault.trace_count,
          share_count: vault.share_count,
          starred_by_me: vault.starred_by_me,
          collaborators: (vault.collaborators ?? []).map((c) => ({
            ...c,
            avatarUrl: sanitizeAvatarUrl(c.avatarUrl) ?? c.avatarUrl,
          })),
        },
      ];
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, vaultPool.length) }, () => worker()));

  const posts = perVault.flat();
  const sliced = posts.slice(0, limit);
  if (!viewerUserId) return sliced;
  return attachStarredByMe(sliced, viewerUserId);
}

async function attachStarredByMe(
  posts: VerseFeedPost[],
  viewerUserId: string,
): Promise<VerseFeedPost[]> {
  const projectIds = [...new Set(posts.map((p) => p.projectId).filter(Boolean))];
  if (projectIds.length === 0) return posts;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return posts;
  const { data } = await admin
    .from("project_stars")
    .select("project_id")
    .eq("user_id", viewerUserId)
    .in("project_id", projectIds);
  const starred = new Set((data ?? []).map((r) => String((r as { project_id: string }).project_id)));
  return posts.map((p) => ({ ...p, starred_by_me: starred.has(p.projectId) }));
}

async function enrichVaultHits(hits: VaultverseVaultHit[]): Promise<VaultverseVaultHit[]> {
  const withCovers = await attachVaultViewcardCovers(await attachVaultSealSummaries(hits));
  const collabMap = await listPublicVaultCollaborators(withCovers.map((v) => v.id));
  const ownerIds = [
    ...new Set(
      withCovers.map((v) => String(v.owner_id || "")).filter(Boolean),
    ),
  ];
  const planByOwner = await loadOwnerPlans(ownerIds);
  const profileByOwner = await loadOwnerProfilesByIds(ownerIds);

  return withCovers.map((v) => {
    const ownerId = String(v.owner_id || "");
    const profile = ownerId ? profileByOwner.get(ownerId) : undefined;
    const handle =
      (profile?.handle || v.owner_handle || "").replace(/^@/, "") || v.owner_handle;
    const cover = normalizeVerseMediaUrl(v.cover_preview_url);
    return {
      ...v,
      cover_preview_url: cover,
      owner_handle: handle,
      owner_display_name: profile?.displayName || v.owner_display_name || handle || null,
      owner_avatar_url: profile?.avatarUrl ?? null,
      owner_plan: planByOwner.get(ownerId) || null,
      collaborators: collabMap.get(v.id) ?? [],
    };
  });
}

/** Owner faces from esi_profiles (same table II.I uses), keyed by user_id. */
async function loadOwnerProfilesByIds(
  ownerIds: string[],
): Promise<Map<string, { handle: string; displayName: string; avatarUrl: string | null }>> {
  const out = new Map<string, { handle: string; displayName: string; avatarUrl: string | null }>();
  const ids = [...new Set(ownerIds.map((id) => String(id || "").trim()).filter(Boolean))];
  if (ids.length === 0) return out;
  const profiles = await getProfilesByUserIds(ids);
  for (const [uid, row] of profiles) {
    const handle = String(row.handle || "").replace(/^@/, "");
    const rawAvatar = row.avatar_url != null ? String(row.avatar_url) : null;
    out.set(uid, {
      handle,
      displayName: String(row.display_name || handle || ""),
      avatarUrl: sanitizeAvatarUrl(rawAvatar) ?? rawAvatar,
    });
  }
  return out;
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

  // Match II.I Time Machine mark: staff / beta seats without a Stripe row still get a tick.
  const unresolved = ownerIds.filter((id) => !out.has(id));
  if (unresolved.length > 0) {
    const marks = await usersHaveTimeMachineMark(unresolved);
    for (const id of unresolved) {
      if (marks.get(id)) out.set(id, "beta");
    }
  }
  return out;
}

function mapVaultRow(row: Record<string, unknown>): VaultverseVaultHit & { owner_id?: string } {
  return {
    id: String(row.id),
    title: String(row.title || ""),
    slug: String(row.slug || row.title || ""),
    state_count: Number(row.state_count ?? 0),
    updated_at: row.updated_at ? String(row.updated_at) : null,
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
