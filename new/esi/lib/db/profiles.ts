import type { User } from "@supabase/supabase-js";
import { isBetaEngineerUser } from "@/lib/beta/membership";
import {
  blankSeededProfileCopy,
  DEFAULT_PRIVATE_PROFILE,
  DEFAULT_PUBLIC_PROFILE,
} from "@/lib/client/profile-store";
import { RESERVED_PROFILE_HANDLES } from "@/lib/copy/free-signup";
import { navUserPayloadFromUser } from "@/lib/auth/nav-user";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { createSupabaseServerClient } from "@/lib/db/server";
import { normalizeIi1Collage } from "@/lib/morpho/triptych-layout";
import { isPlaceholderProfileHandle, ownerSlugFromEmail, slugify } from "@/lib/utils/slug";
import type { PublicProjectSummary } from "@/lib/portfolio/build-public-feed";
import { attachVaultViewcardCovers } from "@/lib/chronicle/vault-viewcard";
import {  parseMediaSlides,
  primaryFromSlides,
  slidesToJson,
  type MomentMediaSlide,
} from "@/lib/db/moment-media-slides";
import type { Visibility } from "@/types/project";
import type { PrivateProfile, ProfileMoment, PublicProfile } from "@/types/profile";

export type ProfileRow = {
  user_id: string;
  handle: string;
  display_name: string;
  first_name: string;
  last_name: string;
  birthday: string | null;
  country_code: string | null;
  signup_provider: "email" | "google" | null;
  bio: string;
  tagline: string;
  avatar_url: string | null;
  studio_note: string;
  default_vault_visibility: "private" | "unlisted" | "public";
  onboarding_complete: boolean;
  pulse_public: boolean;
  pulse_note: string;
  avatar_object_position: string;
  pinned_project_ids: string[];
  created_at: string;
  updated_at: string;
};

export type ExploreDesigner = {
  handle: string;
  displayName: string;
  tagline: string;
  avatarUrl?: string;
  publicProjectCount: number;
};

function isMissingTable(message: string): boolean {
  return /esi_profiles|esi_profile_moments|relation|does not exist/i.test(message);
}

const MOMENT_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function normalizeProfileHandle(raw: string): string {
  return slugify(raw.replace(/^@+/, "").trim(), 40);
}

export function isValidProfileHandle(handle: string): boolean {
  const h = handle.trim().toLowerCase();
  if (h.length < 3 || h.length > 40) return false;
  if (RESERVED_PROFILE_HANDLES.has(h)) return false;
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(h)) return false;
  return true;
}

/** True when no other profile owns this handle (current user excluded). */
export async function isProfileHandleAvailable(
  handle: string,
  excludeUserId?: string
): Promise<boolean> {
  const normalized = normalizeProfileHandle(handle);
  if (!isValidProfileHandle(normalized)) return false;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  let query = admin.from("esi_profiles").select("user_id").ilike("handle", normalized).limit(1);
  if (excludeUserId) {
    query = query.neq("user_id", excludeUserId);
  }

  const { data, error } = await query.maybeSingle();
  if (error) {
    if (isMissingTable(error.message)) return true;
    throw new Error(error.message);
  }
  return data == null;
}

/** Pick a free handle near `preferred` (current user excluded). */
export async function allocateAvailableHandle(
  preferred: string,
  excludeUserId?: string,
): Promise<string> {
  const base = normalizeProfileHandle(preferred) || "user";
  const root = base.slice(0, 32);
  const candidates = [
    base,
    `${root}-${(excludeUserId ?? "esi").replace(/[^a-z0-9]/gi, "").slice(0, 6) || "esi"}`,
    `${root}-${Date.now().toString(36).slice(-4)}`,
    `${root}-${Math.random().toString(36).slice(2, 6)}`,
  ];

  for (const candidate of candidates) {
    const handle = normalizeProfileHandle(candidate).slice(0, 40);
    if (await isProfileHandleAvailable(handle, excludeUserId)) return handle;
  }

  return normalizeProfileHandle(`${root}-${Date.now().toString(36)}`).slice(0, 40);
}

function mapPublicProfile(row: ProfileRow): PublicProfile {
  return {
    handle: row.handle,
    displayName: row.display_name,
    bio: row.bio,
    tagline: row.tagline,
    avatarUrl: row.avatar_url ?? undefined,
    avatarObjectPosition: row.avatar_object_position || "50% 50%",
    pulseNote: row.pulse_note || undefined,
  };
}

function mapPrivateProfile(row: ProfileRow): PrivateProfile {
  return {
    studioNote: row.studio_note,
    defaultVaultVisibility: row.default_vault_visibility,
    pulsePublic: row.pulse_public,
    pinnedProjectIds: row.pinned_project_ids ?? [],
  };
}

function defaultHandleForUser(user: User): string {
  const payload = navUserPayloadFromUser(user);
  const fromMeta = payload.ownerHandle;
  if (!isPlaceholderProfileHandle(fromMeta)) return fromMeta;
  return ownerSlugFromEmail(user.email);
}

function defaultDisplayName(user: User): string {
  return navUserPayloadFromUser(user).displayName;
}

export function profileRowFromUser(user: User): Omit<ProfileRow, "created_at" | "updated_at"> {
  const handle = defaultHandleForUser(user);
  return {
    user_id: user.id,
    handle,
    display_name: defaultDisplayName(user),
    first_name: "",
    last_name: "",
    birthday: null,
    country_code: null,
    signup_provider: null,
    bio: DEFAULT_PUBLIC_PROFILE.bio,
    tagline: DEFAULT_PUBLIC_PROFILE.tagline,
    avatar_url: null,
    studio_note: DEFAULT_PRIVATE_PROFILE.studioNote,
    default_vault_visibility: DEFAULT_PRIVATE_PROFILE.defaultVaultVisibility,
    onboarding_complete: false,
    pulse_public: false,
    pulse_note: "",
    avatar_object_position: "50% 50%",
    pinned_project_ids: [],
  };
}

function mapRow(raw: Record<string, unknown>): ProfileRow {
  const providerRaw = raw.signup_provider != null ? String(raw.signup_provider) : null;
  const signup_provider =
    providerRaw === "email" || providerRaw === "google" ? providerRaw : null;
  const birthdayRaw = raw.birthday != null ? String(raw.birthday).slice(0, 10) : null;
  const countryRaw = raw.country_code != null ? String(raw.country_code).toUpperCase() : null;
  return {
    user_id: String(raw.user_id),
    handle: String(raw.handle),
    display_name: String(raw.display_name ?? ""),
    first_name: String(raw.first_name ?? ""),
    last_name: String(raw.last_name ?? ""),
    birthday: birthdayRaw && /^\d{4}-\d{2}-\d{2}$/.test(birthdayRaw) ? birthdayRaw : null,
    country_code: countryRaw && /^[A-Z]{2}$/.test(countryRaw) ? countryRaw : null,
    signup_provider,
    bio: blankSeededProfileCopy(String(raw.bio ?? "")),
    tagline: blankSeededProfileCopy(String(raw.tagline ?? "")),
    avatar_url: (() => {
      const rawAvatar = raw.avatar_url != null ? String(raw.avatar_url) : null;
      if (!rawAvatar) return null;
      // Lazy import avoided: keep map sync; strip data: here to stop Safari OOM on SSR.
      if (/^data:/i.test(rawAvatar)) return null;
      return rawAvatar;
    })(),
    studio_note: String(raw.studio_note ?? DEFAULT_PRIVATE_PROFILE.studioNote),
    default_vault_visibility:
      raw.default_vault_visibility === "public" || raw.default_vault_visibility === "unlisted"
        ? raw.default_vault_visibility
        : "private",
    onboarding_complete: Boolean(raw.onboarding_complete),
    pulse_public: raw.pulse_public != null ? Boolean(raw.pulse_public) : false,
    pulse_note: raw.pulse_note != null ? String(raw.pulse_note) : "",
    avatar_object_position:
      raw.avatar_object_position != null ? String(raw.avatar_object_position) : "50% 50%",
    pinned_project_ids: Array.isArray(raw.pinned_project_ids)
      ? raw.pinned_project_ids.map(String)
      : [],
    created_at: String(raw.created_at),
    updated_at: String(raw.updated_at),
  };
}

export async function ensureProfileForUser(user: User): Promise<ProfileRow | null> {
  const existing = await getProfileByUserId(user.id);
  if (existing) return existing;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const seed = profileRowFromUser(user);
  let handle = seed.handle;

  for (let attempt = 0; attempt < 5; attempt++) {
    if (attempt > 0) {
      handle = await allocateAvailableHandle(seed.handle, user.id);
    }

    const { data, error } = await admin
      .from("esi_profiles")
      .insert({
        user_id: seed.user_id,
        handle,
        display_name: seed.display_name,
        bio: seed.bio,
        tagline: seed.tagline,
        studio_note: seed.studio_note,
        default_vault_visibility: seed.default_vault_visibility,
        onboarding_complete: false,
      })
      .select("*")
      .single();

    if (!error) return mapRow(data as Record<string, unknown>);
    if (isMissingTable(error.message)) return null;

    if (/duplicate|unique/i.test(error.message)) {
      const raced = await getProfileByUserId(user.id);
      if (raced) return raced;
      // Handle collision with another profile — retry with a free handle.
      continue;
    }

    throw new Error(error.message);
  }

  return getProfileByUserId(user.id);
}

export async function getProfileByUserId(userId: string): Promise<ProfileRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data, error } = await admin
    .from("esi_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    if (isMissingTable(error.message)) return null;
    throw new Error(error.message);
  }

  return data ? mapRow(data as Record<string, unknown>) : null;
}

/** Batch profile load for Line feed authors (avoids N+1 pool hits). */
export async function getProfilesByUserIds(
  userIds: string[],
): Promise<Map<string, ProfileRow>> {
  const out = new Map<string, ProfileRow>();
  const ids = [...new Set(userIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) return out;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;

  const { data, error } = await admin.from("esi_profiles").select("*").in("user_id", ids);

  if (error) {
    if (isMissingTable(error.message)) return out;
    throw new Error(error.message);
  }

  for (const row of data ?? []) {
    const mapped = mapRow(row as Record<string, unknown>);
    out.set(mapped.user_id, mapped);
  }
  return out;
}

export async function getProfileByHandle(handle: string): Promise<ProfileRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const normalized = normalizeProfileHandle(handle);
  const { data, error } = await admin
    .from("esi_profiles")
    .select("*")
    .ilike("handle", normalized)
    .eq("onboarding_complete", true)
    .maybeSingle();

  if (error) {
    if (isMissingTable(error.message)) return null;
    throw new Error(error.message);
  }

  return data ? mapRow(data as Record<string, unknown>) : null;
}

/** Handle lookup without onboarding gate (social edges, owner tooling). */
export async function getProfileByHandleAny(handle: string): Promise<ProfileRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const normalized = normalizeProfileHandle(handle);
  const { data, error } = await admin
    .from("esi_profiles")
    .select("*")
    .ilike("handle", normalized)
    .maybeSingle();

  if (error) {
    if (isMissingTable(error.message)) return null;
    throw new Error(error.message);
  }

  return data ? mapRow(data as Record<string, unknown>) : null;
}

export type ProfileHandleSearchHit = {
  user_id: string;
  handle: string;
  display_name: string;
  avatar_url: string | null;
};

export type ExploreProfileSearchHit = ProfileHandleSearchHit & {
  tagline: string;
};

/** Prefix typeahead for vault collaborator invite (onboarded profiles only). */
export async function searchProfilesByHandlePrefix(
  query: string,
  limit = 8
): Promise<ProfileHandleSearchHit[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const q = normalizeProfileHandle(query);
  if (q.length < 1) return [];

  const take = Math.min(Math.max(limit, 1), 20);
  const { data, error } = await admin
    .from("esi_profiles")
    .select("user_id, handle, display_name, avatar_url")
    .eq("onboarding_complete", true)
    .ilike("handle", `${q}%`)
    .order("handle", { ascending: true })
    .limit(take);

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => ({
    user_id: String((row as { user_id: string }).user_id),
    handle: String((row as { handle: string }).handle),
    display_name: String((row as { display_name: string }).display_name || ""),
    avatar_url:
      (row as { avatar_url?: string | null }).avatar_url != null
        ? String((row as { avatar_url: string }).avatar_url)
        : null,
  }));
}

/**
 * Public explore search: handle prefix/contains + display name contains.
 * Used by II.I Search (people + work filter).
 */
export async function searchExploreProfiles(
  query: string,
  limit = 12
): Promise<ExploreProfileSearchHit[]> {
  const adminOrNull = createSupabaseServiceRoleClient();
  if (!adminOrNull) return [];
  const db = adminOrNull;

  const raw = query.replace(/^@+/, "").trim();
  if (raw.length < 1) return [];

  const take = Math.min(Math.max(limit, 1), 20);
  const handleQ = normalizeProfileHandle(raw);
  const safeContains = raw.replace(/[%_,]/g, "").slice(0, 40);
  const byId = new Map<string, ExploreProfileSearchHit>();

  function mapRow(row: Record<string, unknown>): ExploreProfileSearchHit {
    return {
      user_id: String(row.user_id),
      handle: String(row.handle),
      display_name: String(row.display_name || ""),
      avatar_url: row.avatar_url != null ? String(row.avatar_url) : null,
      tagline: String(row.tagline || ""),
    };
  }

  async function pull(filter: {
    column: "handle" | "display_name";
    pattern: string;
  }) {
    const { data, error } = await db
      .from("esi_profiles")
      .select("user_id, handle, display_name, avatar_url, tagline")
      .eq("onboarding_complete", true)
      .ilike(filter.column, filter.pattern)
      .order("handle", { ascending: true })
      .limit(take);

    if (error) {
      if (isMissingTable(error.message)) return;
      throw new Error(error.message);
    }
    for (const row of data ?? []) {
      const hit = mapRow(row as Record<string, unknown>);
      if (!byId.has(hit.user_id)) byId.set(hit.user_id, hit);
    }
  }

  try {
    if (handleQ.length >= 1) {
      await pull({ column: "handle", pattern: `${handleQ}%` });
      if (byId.size < take) {
        await pull({ column: "handle", pattern: `%${handleQ}%` });
      }
    }
    if (safeContains.length >= 1 && byId.size < take) {
      await pull({ column: "display_name", pattern: `%${safeContains}%` });
    }
  } catch (e) {
    if (e instanceof Error && isMissingTable(e.message)) return [];
    throw e;
  }

  return Array.from(byId.values()).slice(0, take);
}

export async function updateProfileForUser(
  userId: string,
  patch: Partial<{
    handle: string;
    display_name: string;
    first_name: string;
    last_name: string;
    birthday: string | null;
    country_code: string | null;
    signup_provider: "email" | "google" | null;
    bio: string;
    tagline: string;
    avatar_url: string | null;
    studio_note: string;
    default_vault_visibility: "private" | "unlisted" | "public";
    onboarding_complete: boolean;
    pulse_public: boolean;
    pulse_note: string;
    avatar_object_position: string;
    pinned_project_ids: string[];
  }>
): Promise<ProfileRow> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.handle != null) updates.handle = normalizeProfileHandle(patch.handle);
  if (patch.display_name != null) updates.display_name = patch.display_name.trim().slice(0, 80);
  if (patch.first_name != null) updates.first_name = patch.first_name.trim().slice(0, 80);
  if (patch.last_name != null) updates.last_name = patch.last_name.trim().slice(0, 80);
  if (patch.birthday !== undefined) {
    if (patch.birthday === null || patch.birthday === "") {
      updates.birthday = null;
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(patch.birthday)) {
      updates.birthday = patch.birthday;
    }
  }
  if (patch.country_code !== undefined) {
    if (patch.country_code === null || patch.country_code === "") {
      updates.country_code = null;
    } else {
      const c = patch.country_code.trim().toUpperCase();
      if (/^[A-Z]{2}$/.test(c)) updates.country_code = c;
    }
  }
  if (patch.signup_provider !== undefined) {
    updates.signup_provider =
      patch.signup_provider === "email" || patch.signup_provider === "google"
        ? patch.signup_provider
        : null;
  }
  if (patch.bio != null) updates.bio = patch.bio.trim().slice(0, 500);
  if (patch.tagline != null) updates.tagline = patch.tagline.trim().slice(0, 120);
  if (patch.avatar_url !== undefined) updates.avatar_url = patch.avatar_url;
  if (patch.studio_note != null) updates.studio_note = patch.studio_note.trim().slice(0, 500);
  if (patch.default_vault_visibility != null) updates.default_vault_visibility = patch.default_vault_visibility;
  if (patch.onboarding_complete != null) updates.onboarding_complete = patch.onboarding_complete;
  if (patch.pulse_public != null) updates.pulse_public = patch.pulse_public;
  if (patch.pulse_note != null) updates.pulse_note = patch.pulse_note.trim().slice(0, 200);
  if (patch.avatar_object_position != null) {
    updates.avatar_object_position = patch.avatar_object_position.trim().slice(0, 32);
  }
  if (patch.pinned_project_ids != null) {
    updates.pinned_project_ids = patch.pinned_project_ids.slice(0, 12);
  }

  const { data, error } = await admin
    .from("esi_profiles")
    .update(updates)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) {
    if (isMissingTable(error.message)) throw new Error("Profile storage is not configured yet.");
    if (/duplicate|unique/i.test(error.message)) throw new Error("That handle is already taken.");
    throw new Error(error.message);
  }

  const row = mapRow(data as Record<string, unknown>);

  // Keep vault public paths on the live handle (`/u/{handle}/{slug}`).
  if (patch.handle != null && row.handle) {
    const synced = normalizeProfileHandle(row.handle);
    if (synced && !isPlaceholderProfileHandle(synced)) {
      const { error: syncError } = await admin
        .from("projects")
        .update({ owner_slug: synced })
        .eq("owner_id", userId);
      if (syncError) {
        console.error("[profiles] owner_slug sync failed", syncError.message);
      }
    }
  }

  return row;
}

export async function listExploreDesigners(limit = 24): Promise<ExploreDesigner[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("esi_profiles")
    .select("handle, display_name, tagline, avatar_url, user_id")
    .eq("onboarding_complete", true)
    .order("updated_at", { ascending: false })
    .limit(limit);

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }

  const out: ExploreDesigner[] = [];
  for (const row of data ?? []) {
    const userId = String(row.user_id);
    const { count } = await admin
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", userId)
      .eq("visibility", "public");

    out.push({
      handle: String(row.handle),
      displayName: String(row.display_name),
      tagline: String(row.tagline),
      avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
      publicProjectCount: count ?? 0,
    });
  }

  return out;
}

type ProfileProjectRow = {
  id: string;
  title: string;
  slug: string | null;
  state_count: number | null;
  last_state_at: string | null;
  visibility?: string | null;
  fork_parent_id?: string | null;
  fork_count?: number | null;
  fork_package?: unknown;
  star_count?: number | null;
  share_count?: number | null;
  trace_count?: number | null;
  public_page_visits?: number | null;
};

function mapProfileProjectRow(row: ProfileProjectRow): PublicProjectSummary {
  const visibilityRaw = String(row.visibility ?? "public");
  const visibility: Visibility =
    visibilityRaw === "private" || visibilityRaw === "unlisted" || visibilityRaw === "public"
      ? visibilityRaw
      : "public";

  let forkHostTool: string | null = null;
  let openExactReady = false;
  const pkg = row.fork_package;
  if (pkg && typeof pkg === "object") {
    const p = pkg as {
      host_tool?: unknown;
      tip_record_id?: unknown;
      tip_artifact?: { content_hash?: unknown };
      parent_vault_id?: unknown;
      child_vault_id?: unknown;
      history_record_ids?: unknown;
      schema_version?: unknown;
    };
    forkHostTool = typeof p.host_tool === "string" ? p.host_tool : null;
    const tipHash =
      p.tip_artifact && typeof p.tip_artifact === "object"
        ? String(p.tip_artifact.content_hash ?? "").trim()
        : "";
    openExactReady = Boolean(
      tipHash &&
        String(p.tip_record_id ?? "").trim() &&
        String(p.parent_vault_id ?? "").trim() &&
        String(p.child_vault_id ?? "").trim() &&
        Array.isArray(p.history_record_ids) &&
        p.history_record_ids.length > 0,
    );
  }

  return {
    id: String(row.id),
    title: String(row.title),
    slug: String(row.slug ?? row.title),
    state_count: Number(row.state_count ?? 0),
    last_state_at: row.last_state_at ? String(row.last_state_at) : null,
    visibility,
    forkParentId: row.fork_parent_id != null ? String(row.fork_parent_id) : null,
    forkCount:
      row.fork_count != null && Number.isFinite(Number(row.fork_count))
        ? Math.max(0, Math.floor(Number(row.fork_count)))
        : 0,
    fork_count:
      row.fork_count != null && Number.isFinite(Number(row.fork_count))
        ? Math.max(0, Math.floor(Number(row.fork_count)))
        : 0,
    star_count: row.star_count != null ? Math.max(0, Math.floor(Number(row.star_count) || 0)) : 0,
    share_count: row.share_count != null ? Math.max(0, Math.floor(Number(row.share_count) || 0)) : 0,
    trace_count: row.trace_count != null ? Math.max(0, Math.floor(Number(row.trace_count) || 0)) : 0,
    public_page_visits:
      row.public_page_visits != null ? Math.max(0, Math.floor(Number(row.public_page_visits) || 0)) : 0,
    forkHostTool,
    openExactReady,
    cover_preview_url:
      (row as { cover_preview_url?: string | null }).cover_preview_url != null
        ? String((row as { cover_preview_url?: string | null }).cover_preview_url).trim() || null
        : null,
    cover_media_kind:
      (row as { cover_media_kind?: string | null }).cover_media_kind === "video"
        ? "video"
        : (row as { cover_media_kind?: string | null }).cover_media_kind === "image"
          ? "image"
          : null,
    cover_mime:
      (row as { cover_mime?: string | null }).cover_mime != null
        ? String((row as { cover_mime?: string | null }).cover_mime).trim() || null
        : null,
  };
}

const PROFILE_PROJECT_SELECT =
  "id, title, slug, state_count, last_state_at, visibility, fork_parent_id, fork_count, fork_package, star_count, share_count, trace_count, public_page_visits, cover_preview_url, cover_media_kind, cover_mime";
const PROFILE_PROJECT_SELECT_BASIC =
  "id, title, slug, state_count, last_state_at, visibility, fork_parent_id, fork_count, star_count, public_page_visits, cover_preview_url, cover_media_kind, cover_mime";
const PROFILE_PROJECT_SELECT_NO_FORK_COUNT =
  "id, title, slug, state_count, last_state_at, visibility, fork_parent_id, fork_package, cover_preview_url";

async function queryProfileProjects(
  userId: string,
  mode: "public_only" | "owner_all",
): Promise<PublicProjectSummary[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const db = admin;

  async function run(select: string) {
    let q = db
      .from("projects")
      .select(select)
      .eq("owner_id", userId)
      .order("updated_at", { ascending: false });
    if (mode === "public_only") {
      q = q.eq("visibility", "public");
    }
    // owner_all: every vault they own (public, unlisted, private, fork or not)
    return q;
  }

  let { data, error } = await run(PROFILE_PROJECT_SELECT);
  if (error) {
    ({ data, error } = await run(PROFILE_PROJECT_SELECT_BASIC));
  }
  if (error) {
    ({ data, error } = await run(PROFILE_PROJECT_SELECT_NO_FORK_COUNT));
  }
  if (error) {
    // Last resort: classic public list without fork columns.
    const fallback = await db
      .from("projects")
      .select("id, title, slug, state_count, last_state_at")
      .eq("owner_id", userId)
      .eq("visibility", "public")
      .order("updated_at", { ascending: false });
    if (fallback.error) return [];
    return (fallback.data ?? []).map((row) =>
      mapProfileProjectRow({
        ...(row as ProfileProjectRow),
        visibility: "public",
        fork_parent_id: null,
        fork_count: 0,
      }),
    );
  }

  const mapped = (data ?? []).map((row) =>
    mapProfileProjectRow(row as unknown as ProfileProjectRow),
  );
  const sample = data?.[0] as Record<string, unknown> | undefined;
  const hasForkCountColumn = Boolean(sample && Object.prototype.hasOwnProperty.call(sample, "fork_count"));
  // Older schemas without fork_count: count child vaults whose fork_parent_id points here.
  if (!hasForkCountColumn && mapped.length > 0) {
    const ids = mapped.map((p) => p.id);
    const { data: children, error: countErr } = await db
      .from("projects")
      .select("fork_parent_id")
      .in("fork_parent_id", ids);
    if (!countErr && children?.length) {
      const byParent = new Map<string, number>();
      for (const row of children) {
        const parent = String(row.fork_parent_id ?? "");
        if (!parent) continue;
        byParent.set(parent, (byParent.get(parent) ?? 0) + 1);
      }
      for (let i = 0; i < mapped.length; i++) {
        const id = mapped[i]?.id;
        if (!id) continue;
        mapped[i] = { ...mapped[i], forkCount: byParent.get(id) ?? 0 };
      }
    }
  }

  return attachVaultViewcardCovers(mapped);
}

/** @deprecated Import from `@/lib/profile/inbound-forks` in client code. */
export { sumInboundVaultForks } from "@/lib/profile/inbound-forks";

/** Public vaults only (explore feed, visitor profiles). */
export async function listPublicProjectsForUser(userId: string) {
  return queryProfileProjects(userId, "public_only");
}

/**
 * Profile vaults / pins source list.
 * Visitors: public vaults only.
 * Owner: every vault they own (any visibility), including private non-fork vaults.
 */
export async function listProfileProjectsForViewer(
  userId: string,
  opts?: { viewerIsOwner?: boolean },
) {
  const viewerIsOwner = Boolean(opts?.viewerIsOwner);
  if (!viewerIsOwner) return listPublicProjectsForUser(userId);
  return queryProfileProjects(userId, "owner_all");
}

export function toProfileApiResponse(row: ProfileRow) {
  return {
    public: mapPublicProfile(row),
    private: mapPrivateProfile(row),
    publicUrl: `/u/${row.handle}`,
    onboardingComplete: row.onboarding_complete,
  };
}

function mapMomentRow(raw: Record<string, unknown>): ProfileMoment {
  const mediaSlides = parseMediaSlides(raw.media_slides);
  return {
    id: String(raw.id),
    userId: raw.user_id != null ? String(raw.user_id) : undefined,
    kind: raw.kind as ProfileMoment["kind"],
    visibility: raw.visibility as ProfileMoment["visibility"],
    caption: String(raw.caption ?? ""),
    createdAt: String(raw.created_at),
    projectId: raw.project_id != null ? String(raw.project_id) : undefined,
    mediaUrl: raw.media_url != null ? String(raw.media_url) : undefined,
    mediaKind: raw.media_kind as ProfileMoment["mediaKind"] | undefined,
    mediaSlides: mediaSlides.length > 0 ? mediaSlides : undefined,
    mediaObjectPosition:
      raw.media_object_position != null ? String(raw.media_object_position) : "50% 50%",
    processUpdatedAt: raw.process_updated_at != null ? String(raw.process_updated_at) : undefined,
    collabMode:
      raw.collab_mode === "lane_triptych" ? "lane_triptych" : ("none" as const),
    feedLayout: raw.feed_layout === "triptych" ? "triptych" : ("single" as const),
    collage: normalizeIi1Collage(raw.collage != null ? String(raw.collage) : "ribbon"),
    aspect: raw.aspect != null ? String(raw.aspect) : undefined,
    archivedAt: raw.archived_at != null ? String(raw.archived_at) : null,
    pinnedAt: raw.pinned_at != null ? String(raw.pinned_at) : null,
    forkParentMomentId:
      raw.fork_parent_moment_id != null ? String(raw.fork_parent_moment_id) : null,
  };
}

type MomentProcessTiming = {
  createdAt: string;
  processUpdatedAt?: string;
};

/** Feed sort key: greatest(created_at, process_updated_at) so continued posts resurface. */
export function momentFeedAt(moment: MomentProcessTiming): string {
  if (!moment.processUpdatedAt) return moment.createdAt;
  const created = new Date(moment.createdAt).getTime();
  const updated = new Date(moment.processUpdatedAt).getTime();
  if (Number.isNaN(updated) || updated <= created) return moment.createdAt;
  return moment.processUpdatedAt;
}

/** True when the owner appended a process stamp after the original publish. */
export function momentProcessContinued(moment: MomentProcessTiming): boolean {
  if (!moment.processUpdatedAt) return false;
  const created = new Date(moment.createdAt).getTime();
  const updated = new Date(moment.processUpdatedAt).getTime();
  return !Number.isNaN(updated) && updated > created;
}

export async function listMomentsForUser(
  userId: string,
  opts?: { limit?: number; offset?: number; archivedOnly?: boolean },
): Promise<ProfileMoment[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const limit = Math.min(Math.max(opts?.limit ?? 48, 1), 120);
  const offset = Math.max(opts?.offset ?? 0, 0);

  const { data, error } = await admin
    .from("esi_profile_moments")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }

  const archivedOnly = Boolean(opts?.archivedOnly);
  const moments = (data ?? [])
    .map((row) => mapMomentRow(row as Record<string, unknown>))
    .filter((m) => (archivedOnly ? Boolean(m.archivedAt) : !m.archivedAt));
  return finalizeMoments(moments);
}

export async function listPublicMomentsForUser(
  userId: string,
  opts?: { limit?: number; offset?: number },
): Promise<ProfileMoment[]> {
  const moments = await listMomentsForUser(userId, opts);
  const visible = moments.filter(
    (m) => m.visibility === "public" || m.visibility === "followers" || m.visibility === "friends",
  );
  try {
    const { listProfileCollabMomentIdsForUser } = await import("@/lib/db/moment-collab-invites");
    const collabIds = await listProfileCollabMomentIdsForUser(userId);
    if (collabIds.length === 0) return visible;
    const extra = (await loadMomentsByIds(collabIds)).filter(
      (m) => m.visibility === "public" || m.visibility === "followers" || m.visibility === "friends",
    );
    const byId = new Map(visible.map((m) => [m.id, m]));
    for (const row of extra) {
      if (!byId.has(row.id)) byId.set(row.id, row);
    }
    return [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return visible;
  }
}

export async function listTaggedMomentsForUser(userId: string): Promise<ProfileMoment[]> {
  try {
    const { listMomentIdsTaggedForUser } = await import("@/lib/db/ii1-moment-tags");
    const ids = await listMomentIdsTaggedForUser(userId);
    return (await loadMomentsByIds(ids)).filter(
      (m) => m.visibility === "public" || m.visibility === "followers" || m.visibility === "friends",
    );
  } catch {
    return [];
  }
}

/** Narrow explore/profile moments by viewer relationship (service-role lists need this). */
export function filterMomentsForViewer(
  moments: ProfileMoment[],
  opts: {
    ownerUserId: string;
    viewerUserId: string | null;
    viewerFollowing: boolean;
    viewerIsFriend: boolean;
  },
): ProfileMoment[] {
  const isOwner = Boolean(opts.viewerUserId && opts.viewerUserId === opts.ownerUserId);
  return moments.filter((m) => {
    if (m.visibility === "public") return true;
    if (isOwner) return true;
    if (m.visibility === "followers") return opts.viewerFollowing || opts.viewerIsFriend;
    if (m.visibility === "friends") return opts.viewerIsFriend;
    return false;
  });
}

export async function createProfileMoment(input: {
  userId: string;
  kind: ProfileMoment["kind"];
  visibility: ProfileMoment["visibility"];
  caption: string;
  projectId?: string;
  mediaUrl?: string;
  mediaKind?: ProfileMoment["mediaKind"];
  mediaSlides?: MomentMediaSlide[];
  mediaObjectPosition?: string;
  feedLayout?: "single" | "triptych";
  collage?: import("@/lib/morpho/post-formats").Ii1Collage;
  aspect?: string;
  cadSheetKey?: string;
  forkParentMomentId?: string;
}): Promise<ProfileMoment> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const slides = input.mediaSlides?.length
    ? slidesToJson(input.mediaSlides)
    : input.mediaUrl
      ? slidesToJson([{ url: input.mediaUrl, mediaKind: input.mediaKind ?? "photo", sortOrder: 0 }])
      : [];
  const primary = primaryFromSlides(slides);
  const mediaUrl = primary.mediaUrl ?? input.mediaUrl ?? null;
  const mediaKind = primary.mediaKind ?? input.mediaKind ?? null;

  const baseRow = {
    user_id: input.userId,
    kind: input.kind,
    visibility: input.visibility,
    caption: input.caption.trim().slice(0, 500),
    project_id: input.projectId ?? null,
    media_url: mediaUrl,
    media_kind: mediaKind,
    media_object_position: input.mediaObjectPosition ?? "50% 50%",
  };

  // Insert cover fields first so posting never depends on media_slides migration.
  const { data, error } = await admin.from("esi_profile_moments").insert(baseRow).select("*").single();
  if (error) throw new Error(error.message);

  if (input.feedLayout === "triptych" && data?.id) {
    const { error: layoutErr } = await admin
      .from("esi_profile_moments")
      .update({ feed_layout: "triptych" })
      .eq("id", String(data.id));
    if (layoutErr && !/feed_layout|schema cache|PGRST204|Could not find/i.test(layoutErr.message)) {
      console.error("[createProfileMoment] feed_layout update failed", layoutErr.message);
    }
  }

  if (input.collage && input.collage !== "ribbon" && data?.id) {
    const { error: collageErr } = await admin
      .from("esi_profile_moments")
      .update({ collage: input.collage })
      .eq("id", String(data.id));
    if (collageErr && !/collage|schema cache|PGRST204|Could not find/i.test(collageErr.message)) {
      console.error("[createProfileMoment] collage update failed", collageErr.message);
    }
  }

  if (input.aspect && data?.id) {
    const { error: aspectErr } = await admin
      .from("esi_profile_moments")
      .update({ aspect: input.aspect })
      .eq("id", String(data.id));
    if (aspectErr && !/aspect|schema cache|PGRST204|Could not find/i.test(aspectErr.message)) {
      console.error("[createProfileMoment] aspect update failed", aspectErr.message);
    }
  }

  if (input.cadSheetKey && data?.id) {
    const { error: sheetErr } = await admin
      .from("esi_profile_moments")
      .update({ cad_sheet_key: input.cadSheetKey.slice(0, 180) })
      .eq("id", String(data.id));
    if (sheetErr && !/cad_sheet_key|schema cache|PGRST204|Could not find/i.test(sheetErr.message)) {
      console.error("[createProfileMoment] cad_sheet_key update failed", sheetErr.message);
    }
  }

  // Multi-slide gallery is best-effort; single-slide posts already use media_url.
  if (slides.length > 1 && data?.id) {
    const { error: slideErr } = await admin
      .from("esi_profile_moments")
      .update({ media_slides: slides })
      .eq("id", String(data.id));
    if (
      slideErr &&
      !/media_slides|schema cache|PGRST204|Could not find/i.test(slideErr.message)
    ) {
      console.error("[createProfileMoment] media_slides update failed", slideErr.message);
    }
  }

  if (input.forkParentMomentId && data?.id) {
    const { error: forkErr } = await admin
      .from("esi_profile_moments")
      .update({ fork_parent_moment_id: input.forkParentMomentId })
      .eq("id", String(data.id));
    if (
      forkErr &&
      !/fork_parent_moment_id|schema cache|PGRST204|Could not find/i.test(forkErr.message)
    ) {
      console.error("[createProfileMoment] fork_parent_moment_id update failed", forkErr.message);
    }
  }

  const mapped = mapMomentRow(data as Record<string, unknown>);
  if (input.forkParentMomentId) {
    mapped.forkParentMomentId = input.forkParentMomentId;
  }
  return mapped;
}

export async function deleteProfileMoment(userId: string, momentId: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { error } = await admin
    .from("esi_profile_moments")
    .delete()
    .eq("user_id", userId)
    .eq("id", momentId);

  if (error) throw new Error(error.message);
}

export async function updateProfileMoment(
  userId: string,
  momentId: string,
  patch: {
    media_object_position?: string;
    media_url?: string;
    media_kind?: ProfileMoment["mediaKind"];
    process_updated_at?: string;
    feed_layout?: "single" | "triptych";
    caption?: string;
    visibility?: ProfileMoment["visibility"];
    /** Soft-hide. Pass true to archive; false to restore. */
    archived?: boolean;
    /** Profile post pin. Pass true to pin; false to unpin. */
    pinned?: boolean;
  },
): Promise<ProfileMoment> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const updates: Record<string, unknown> = {};
  if (patch.media_object_position != null) {
    updates.media_object_position = patch.media_object_position.trim().slice(0, 32);
  }
  if (patch.media_url !== undefined) updates.media_url = patch.media_url;
  if (patch.media_kind !== undefined) updates.media_kind = patch.media_kind;
  if (patch.process_updated_at !== undefined) updates.process_updated_at = patch.process_updated_at;
  if (patch.feed_layout === "single" || patch.feed_layout === "triptych") {
    updates.feed_layout = patch.feed_layout;
  }
  if (patch.caption !== undefined) {
    updates.caption = patch.caption.trim().slice(0, 500);
  }
  if (
    patch.visibility === "public" ||
    patch.visibility === "private" ||
    patch.visibility === "followers" ||
    patch.visibility === "friends"
  ) {
    updates.visibility = patch.visibility;
  }
  if (patch.archived === true) updates.archived_at = new Date().toISOString();
  if (patch.archived === false) updates.archived_at = null;
  if (patch.pinned === true) {
    const { count, error: countErr } = await admin
      .from("esi_profile_moments")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .not("pinned_at", "is", null)
      .is("archived_at", null);
    if (countErr && !/pinned_at|column/i.test(countErr.message)) {
      throw new Error(countErr.message);
    }
    if ((count ?? 0) >= 12) {
      throw new Error("You can pin up to 12 posts");
    }
    updates.pinned_at = new Date().toISOString();
  }
  if (patch.pinned === false) updates.pinned_at = null;

  const { data, error } = await admin
    .from("esi_profile_moments")
    .update(updates)
    .eq("user_id", userId)
    .eq("id", momentId)
    .select("*")
    .single();

  if (error) {
    if (/pinned_at/i.test(error.message)) {
      throw new Error("Pinning is not available on this host yet");
    }
    throw new Error(error.message);
  }
  return mapMomentRow(data as Record<string, unknown>);
}

export async function getProfileStateForUser(user: User) {
  const timeMachineMark = await isBetaEngineerUser(user.id, user.email);
  const row = (await ensureProfileForUser(user)) ?? null;
  if (!row) {
    const handle = defaultHandleForUser(user);
    const name = defaultDisplayName(user);
    return {
      public: { ...DEFAULT_PUBLIC_PROFILE, handle, displayName: name, timeMachineMark },
      private: DEFAULT_PRIVATE_PROFILE,
      publicUrl: handle ? `/u/${handle}` : null,
      onboardingComplete: false,
      usingDb: false,
      timeMachineMark,
    };
  }

  const mapped = toProfileApiResponse(row);
  return {
    ...mapped,
    usingDb: true,
    public: { ...mapped.public, timeMachineMark },
    timeMachineMark,
  };
}

export async function profileNeedsOnboarding(userId: string): Promise<boolean> {
  try {
    const row = await getProfileByUserId(userId);
    if (!row) return true;
    return !row.onboarding_complete;
  } catch {
    // Transient profile read failures should not crash Explore Home.
    return false;
  }
}

/** Server client read for owner (respects RLS when service role unavailable). */
export async function getProfileForSessionUser(userId: string): Promise<ProfileRow | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return getProfileByUserId(userId);

  const { data, error } = await supabase
    .from("esi_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    if (isMissingTable(error.message)) return null;
    return getProfileByUserId(userId);
  }

  return data ? mapRow(data as Record<string, unknown>) : null;
}

async function attachAuthorsToMoments(moments: ProfileMoment[]): Promise<ProfileMoment[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return moments;
  const userIds = [...new Set(moments.map((m) => m.userId).filter((id): id is string => Boolean(id)))];
  if (userIds.length === 0) return moments;
  const { data } = await admin
    .from("esi_profiles")
    .select("user_id, handle, display_name, avatar_url")
    .in("user_id", userIds);
  const byId = new Map(
    (data ?? []).map((p) => [
      String(p.user_id),
      {
        handle: String(p.handle ?? ""),
        displayName: String(p.display_name ?? p.handle ?? ""),
        avatarUrl: p.avatar_url != null ? String(p.avatar_url) : undefined,
      },
    ]),
  );
  return moments.map((m) => {
    const author = m.userId ? byId.get(m.userId) : undefined;
    if (!author?.handle) return m;
    return { ...m, author };
  });
}

/** Resolve fork-parent author (handle + avatar) for media forks. */
async function attachForkParentsToMoments(moments: ProfileMoment[]): Promise<ProfileMoment[]> {
  const parentIds = [
    ...new Set(
      moments
        .map((m) => m.forkParentMomentId)
        .filter((id): id is string => Boolean(id && MOMENT_UUID_RE.test(id))),
    ),
  ];
  if (parentIds.length === 0) return moments;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return moments;

  const { data: parentRows, error: parentErr } = await admin
    .from("esi_profile_moments")
    .select("id, user_id")
    .in("id", parentIds);
  if (parentErr || !parentRows?.length) return moments;

  const ownerByMoment = new Map<string, string>();
  for (const row of parentRows) {
    const mid = String(row.id);
    const uid = row.user_id != null ? String(row.user_id) : "";
    if (mid && uid) ownerByMoment.set(mid, uid);
  }
  const ownerIds = [...new Set(ownerByMoment.values())];
  if (ownerIds.length === 0) return moments;

  const { data: profiles } = await admin
    .from("esi_profiles")
    .select("user_id, handle, display_name, avatar_url")
    .in("user_id", ownerIds);
  const authorByUser = new Map(
    (profiles ?? []).map((p) => [
      String(p.user_id),
      {
        userId: String(p.user_id),
        handle: String(p.handle ?? ""),
        displayName: String(p.display_name ?? p.handle ?? ""),
        avatarUrl: p.avatar_url != null ? String(p.avatar_url) : undefined,
      },
    ]),
  );

  return moments.map((m) => {
    if (!m.forkParentMomentId) return m;
    const ownerId = ownerByMoment.get(m.forkParentMomentId);
    const author = ownerId ? authorByUser.get(ownerId) : undefined;
    if (!author?.handle) return m;
    return { ...m, forkParentAuthor: author };
  });
}

async function finalizeMoments(moments: ProfileMoment[]): Promise<ProfileMoment[]> {
  let next = moments;
  const { attachProcessStampsToMoments } = await import("@/lib/db/process-stamps");
  next = await attachProcessStampsToMoments(next);
  try {
    const { listTagsForMoments } = await import("@/lib/db/ii1-moment-tags");
    const tagsByMoment = await listTagsForMoments(next.map((m) => m.id));
    next = next.map((m) => ({
      ...m,
      taggedPeople: tagsByMoment.get(m.id) ?? m.taggedPeople,
    }));
  } catch {
    /* tags optional */
  }
  next = await attachAuthorsToMoments(next);
  return attachForkParentsToMoments(next);
}

export async function loadMomentsByIds(ids: string[]): Promise<ProfileMoment[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const unique = [
    ...new Set(ids.map((id) => id.trim()).filter((id) => MOMENT_UUID_RE.test(id))),
  ];
  if (unique.length === 0) return [];
  const { data, error } = await admin.from("esi_profile_moments").select("*").in("id", unique);
  if (error) {
    if (isMissingTable(error.message) || /invalid input syntax for type uuid/i.test(error.message)) {
      return [];
    }
    throw new Error(error.message);
  }
  const moments = (data ?? [])
    .map((row) => mapMomentRow(row as Record<string, unknown>))
    .filter((m) => !m.archivedAt);
  return finalizeMoments(moments);
}
