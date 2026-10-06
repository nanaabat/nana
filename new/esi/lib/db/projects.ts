import { attachVaultSealSummaries } from "@/lib/db/vault-seal-summary";
/**
 * Project CRUD for Esi. Used by API routes.
 * Run migrations including 20260305100000_projects_slug_readme_license.sql.
 */

import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { canAddProject, resolvePlanForUser } from "@/lib/billing/resolve-plan";
import { DESCRIPTION_MAX_WORDS } from "@/lib/constants/project-create";
import { getProfileByUserId, isValidProfileHandle, normalizeProfileHandle } from "@/lib/db/profiles";
import { isReservedVaultPathSlug } from "@/lib/projects/public-vault-href";
import { isPlaceholderProfileHandle, ownerSlugFromEmail, ownerSlugFromUserMetadata, slugify } from "@/lib/utils/slug";
import { attachVaultViewcardCovers } from "@/lib/chronicle/vault-viewcard";
import type { Project, ProjectWithMeta, WatchLevel } from "@/types/project";
import type { ForkPackage, ForkPackageCredit, ForkHostPackageInput } from "@/lib/ooo/fork-package";
import type { SupabaseClient, User } from "@supabase/supabase-js";

const PROJECT_SELECT_CORE =
  "id, owner_id, title, description, visibility, created_at, updated_at, slug, owner_slug, license, readme, template_key, last_state_at, state_count, storage_bytes, fork_parent_id, star_count, public_page_visits, fork_count, share_count, trace_count, vault_world, cover_preview_url, cover_record_id, cover_media_kind, cover_mime";

const PROJECT_SELECT_CORE_COVER_BASIC =
  "id, owner_id, title, description, visibility, created_at, updated_at, slug, owner_slug, license, readme, template_key, last_state_at, state_count, storage_bytes, fork_parent_id, star_count, public_page_visits, fork_count, cover_preview_url, cover_record_id";

const PROJECT_SELECT_CORE_NO_COVER =
  "id, owner_id, title, description, visibility, created_at, updated_at, slug, owner_slug, license, readme, template_key, last_state_at, state_count, storage_bytes, fork_parent_id, star_count, public_page_visits, fork_count";

const PROJECT_SELECT_CORE_NO_VERSE =
  "id, owner_id, title, description, visibility, created_at, updated_at, slug, owner_slug, license, readme, template_key, last_state_at, state_count, storage_bytes, fork_parent_id, star_count, public_page_visits, fork_count, cover_preview_url, cover_record_id, cover_media_kind, cover_mime";

const PROJECT_SELECT =
  PROJECT_SELECT_CORE + ", fork_package, fork_credit, fork_license_accepted_at";

function isMissingForkPackageColumn(message: string): boolean {
  return /fork_package|fork_credit|fork_license_accepted_at|schema cache|column/i.test(message);
}

function isMissingCoverKindColumn(message: string): boolean {
  return /cover_media_kind|cover_mime/i.test(message);
}

function isMissingVerseEngagementColumn(message: string): boolean {
  return /share_count|trace_count|vault_world/i.test(message);
}

function isMissingCoverColumn(message: string): boolean {
  return /cover_preview_url|cover_record_id|cover_updated_at|cover_media_kind|cover_mime|schema cache|column/i.test(
    message,
  );
}

function projectSelectCoreForError(message: string): string {
  if (isMissingVerseEngagementColumn(message) && !isMissingCoverColumn(message)) {
    return PROJECT_SELECT_CORE_NO_VERSE;
  }
  if (isMissingCoverKindColumn(message) && !/cover_preview_url|cover_record_id/i.test(message)) {
    return PROJECT_SELECT_CORE_COVER_BASIC;
  }
  if (isMissingCoverColumn(message)) return PROJECT_SELECT_CORE_NO_COVER;
  return PROJECT_SELECT_CORE;
}

function normalizeProjectRow(row: Record<string, unknown>): Project {
  return {
    id: String(row.id),
    owner_id: String(row.owner_id),
    title: String(row.title),
    description: row.description != null ? String(row.description) : null,
    visibility: row.visibility as Project["visibility"],
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    slug: row.slug != null ? String(row.slug) : slugify(String(row.title)),
    owner_slug: row.owner_slug != null ? String(row.owner_slug) : "user",
    license: row.license != null ? String(row.license) : null,
    readme: row.readme != null ? String(row.readme) : null,
    template_key: row.template_key != null ? String(row.template_key) : null,
  };
}

function normalizeProjectWithMetaRow(row: Record<string, unknown>): ProjectWithMeta {
  const p = normalizeProjectRow(row);
  return {
    ...p,
    last_state_at:
      row.last_state_at != null ? String(row.last_state_at) : null,
    state_count:
      typeof row.state_count === "number" ? row.state_count : Number(row.state_count ?? 0),
    storage_bytes:
      typeof row.storage_bytes === "number"
        ? row.storage_bytes
        : Number(row.storage_bytes ?? 0),
    fork_parent_id: row.fork_parent_id != null ? String(row.fork_parent_id) : null,
    star_count: typeof row.star_count === "number" ? row.star_count : Number(row.star_count ?? 0),
    public_page_visits:
      typeof row.public_page_visits === "number"
        ? row.public_page_visits
        : Number(row.public_page_visits ?? 0),
    fork_count: typeof row.fork_count === "number" ? row.fork_count : Number(row.fork_count ?? 0),
    fork_package:
      row.fork_package != null && typeof row.fork_package === "object"
        ? (row.fork_package as ForkPackage)
        : null,
    fork_credit:
      row.fork_credit != null && typeof row.fork_credit === "object"
        ? (row.fork_credit as ForkPackageCredit)
        : null,
    fork_license_accepted_at:
      row.fork_license_accepted_at != null ? String(row.fork_license_accepted_at) : null,
    cover_preview_url:
      row.cover_preview_url != null && String(row.cover_preview_url).trim()
        ? String(row.cover_preview_url).trim()
        : null,
    cover_record_id:
      row.cover_record_id != null && String(row.cover_record_id).trim()
        ? String(row.cover_record_id).trim()
        : null,
    cover_media_kind:
      row.cover_media_kind === "video"
        ? "video"
        : row.cover_media_kind === "image"
          ? "image"
          : null,
    cover_mime:
      row.cover_mime != null && String(row.cover_mime).trim()
        ? String(row.cover_mime).trim()
        : null,
    vault_world:
      row.vault_world != null && String(row.vault_world).trim()
        ? String(row.vault_world).trim()
        : null,
    share_count:
      typeof row.share_count === "number" ? row.share_count : Number(row.share_count ?? 0),
    trace_count:
      typeof row.trace_count === "number" ? row.trace_count : Number(row.trace_count ?? 0),
  };
}

const ALLOWED_WATCH_CUSTOM_EVENTS = new Set([
  "commits",
  "stars",
  "forks",
  "releases",
  "comments",
  "mentions",
]);

function parseWatchLevel(raw: string | null | undefined): WatchLevel {
  if (raw === "all" || raw === "ignore" || raw === "custom" || raw === "participating") return raw;
  return "participating";
}

export function normalizeWatchCustomEvents(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => String(x).toLowerCase().trim())
    .filter((k) => ALLOWED_WATCH_CUSTOM_EVENTS.has(k));
}

async function enrichProjectStarredByMe(
  supabase: SupabaseClient,
  project: ProjectWithMeta,
  userId: string
): Promise<ProjectWithMeta> {
  const { data } = await supabase
    .from("project_stars")
    .select("project_id")
    .eq("project_id", project.id)
    .eq("user_id", userId)
    .maybeSingle();
  return { ...project, starred_by_me: Boolean(data) };
}

async function enrichProjectWatchSettings(
  supabase: SupabaseClient,
  project: ProjectWithMeta,
  userId: string
): Promise<ProjectWithMeta> {
  const { data } = await supabase
    .from("project_watch_subscriptions")
    .select("level, custom_events")
    .eq("project_id", project.id)
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) return project;
  const row = data as { level: string; custom_events: unknown };
  return {
    ...project,
    watch_level: parseWatchLevel(row.level),
    watch_custom_events: normalizeWatchCustomEvents(row.custom_events),
  };
}

async function enrichProjectSessionMeta(
  supabase: SupabaseClient,
  project: ProjectWithMeta,
  userId: string
): Promise<ProjectWithMeta> {
  let p = await enrichProjectStarredByMe(supabase, project, userId);
  p = await enrichProjectWatchSettings(supabase, p, userId);
  return (await attachVaultSealSummaries([p]))[0];
}

function publicOwnerHandle(user: User): string {
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const fromMeta = ownerSlugFromUserMetadata(meta);
  if (fromMeta !== "user") return fromMeta;
  return ownerSlugFromEmail(user.email);
}

/** Prefer live II.I handle so /u/{handle}/{slug} stays in sync with the profile. */
async function ownerSlugForUser(user: User): Promise<string> {
  try {
    const profile = await getProfileByUserId(user.id);
    const handle = profile?.handle ? normalizeProfileHandle(profile.handle) : "";
    if (handle && !isPlaceholderProfileHandle(handle) && isValidProfileHandle(handle)) {
      return handle;
    }
  } catch {
    // Profile table may be unavailable in some local setups.
  }
  return publicOwnerHandle(user);
}

function allocateVaultSlug(base: string, attempt: number): string {
  let candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
  if (isReservedVaultPathSlug(candidate)) {
    candidate = attempt === 0 ? `${base}-vault` : `${base}-vault-${attempt + 1}`;
  }
  return candidate;
}

export async function createProject(
  user: User,
  input: {
    title: string;
    description?: string;
    visibility: "private" | "unlisted" | "public";
    license?: string | null;
    readme?: string | null;
    template_key?: string | null;
    slugOverride?: string | null;
    /** When set, this vault is a fork of the given project id (increments parent fork_count). */
    forkParentId?: string | null;
    /**
     * Rhino / Desk link after Bearer auth: route verified user, but PostgREST RLS
     * may not see auth.uid() on insert. Service role writes owner_id explicitly.
     */
    serviceRole?: boolean;
    /** Core vault id (proj_*) when createProject is part of OooConnect link. */
    canonicalVaultId?: string | null;
    /** OOO fork parent vault id when linking a forked Core vault. */
    forkParentVaultId?: string | null;
  }
): Promise<{ project: ProjectWithMeta } | { limitReached: true; existing: ProjectWithMeta[] }> {
  const ownerId = user.id;
  const supabase = await createSupabaseServerClient();
  const plan = await resolvePlanForUser(ownerId, user.email);
  const useServiceRole = Boolean(input.serviceRole);

  let existing: ProjectWithMeta[];
  if (useServiceRole) {
    const adminForList = createSupabaseServiceRoleClient();
    if (!adminForList) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
    const { data, error } = await adminForList
      .from("projects")
      .select(PROJECT_SELECT_CORE)
      .eq("owner_id", ownerId);
    if (error) throw new Error(error.message);
    existing = (data ?? []).map((row) =>
      normalizeProjectWithMetaRow(row as unknown as Record<string, unknown>)
    );
  } else {
    existing = await listProjectsForUser(ownerId);
  }
  if (!canAddProject(plan, existing)) return { limitReached: true, existing };

  const owner_slug = await ownerSlugForUser(user);
  let baseSlug = input.slugOverride?.trim()
    ? slugify(input.slugOverride)
    : slugify(input.title.trim());
  if (isReservedVaultPathSlug(baseSlug)) {
    baseSlug = `${baseSlug}-vault`;
  }

  const license = input.license?.trim() || null;
  const readme = input.readme?.trim() || null;
  const template_key =
    input.template_key && input.template_key !== "none" ? input.template_key : null;

  // Forks of another account's vault: write with service role so fork_parent_id
  // FK is not blocked when the parent row is not visible under the forker's RLS.
  const forkParentId = input.forkParentId?.trim() || null;
  const admin = forkParentId || useServiceRole ? createSupabaseServiceRoleClient() : null;
  const writer = admin ?? supabase;

  for (let i = 0; i < 20; i++) {
    const slug = allocateVaultSlug(baseSlug, i);
    const { data, error } = await writer
      .from("projects")
      .insert({
        owner_id: ownerId,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        visibility: input.visibility,
        slug,
        owner_slug,
        license,
        readme,
        template_key,
        fork_parent_id: forkParentId,
      })
      .select(PROJECT_SELECT_CORE)
      .single();

    if (!error && data) {
      const project = await enrichProjectSessionMeta(
        supabase,
        normalizeProjectWithMetaRow(data as unknown as Record<string, unknown>),
        ownerId
      );
      try {
        const { getVaultLinkByProjectId } = await import("@/lib/db/ooo-vault-links");
        const { ensureCanonicalVaultLink } = await import("@/lib/vault/resolve-vault-id");
        let forkParentVaultId: string | null = input.forkParentVaultId ?? null;
        if (!forkParentVaultId && forkParentId) {
          const parentLink = await getVaultLinkByProjectId(forkParentId);
          forkParentVaultId = parentLink?.vault_id ?? null;
        }
        await ensureCanonicalVaultLink({
          projectId: project.id,
          ownerId,
          vaultId: input.canonicalVaultId,
          forkParentVaultId,
        });
      } catch {
        // Non-fatal: legacy path may backfill on first OooConnect.
      }
      return { project };
    }
    if (error?.code === "23505" || /unique|duplicate/i.test(error?.message ?? "")) {
      continue;
    }
    if (error) throw new Error(error.message);
  }
  throw new Error("Could not allocate a unique project URL slug. Try a different name.");
}

async function getOwnedProjectWithClient(
  client: SupabaseClient | null,
  projectId: string,
  ownerId: string,
): Promise<ProjectWithMeta | null> {
  if (!client) return null;
  const primary = await client
    .from("projects")
    .select(PROJECT_SELECT)
    .eq("id", projectId)
    .eq("owner_id", ownerId)
    .maybeSingle();

  const fallback =
    primary.error && isMissingForkPackageColumn(primary.error.message)
      ? await client
          .from("projects")
          .select(PROJECT_SELECT_CORE)
          .eq("id", projectId)
          .eq("owner_id", ownerId)
          .maybeSingle()
      : null;

  const error = fallback?.error ?? primary.error;
  const data = fallback?.data ?? primary.data;
  if (error || !data) return null;
  const base = normalizeProjectWithMetaRow(data as unknown as Record<string, unknown>);
  const session = await createSupabaseServerClient();
  return enrichProjectSessionMeta(session, base, ownerId);
}

export async function getProjectById(
  projectId: string,
  ownerId: string
): Promise<ProjectWithMeta | null> {
  const supabase = await createSupabaseServerClient();
  return getOwnedProjectWithClient(supabase, projectId, ownerId);
}

/**
 * Load a vault for any member (owner or collaborator).
 * Prefer session RLS (after projects_select_collaborators); fall back to service role
 * when membership is known but private rows are still owner-gated.
 */
export async function getProjectForMember(
  projectId: string,
  userId: string
): Promise<ProjectWithMeta | null> {
  const { getProjectRole } = await import("@/lib/db/project-access");
  const role = await getProjectRole(projectId, userId);
  if (role === "none") return null;

  const admin = createSupabaseServiceRoleClient();

  if (role === "owner") {
    // Prefer service role for CAD lease requests: cookie session may be anon, and
    // projects RLS calling user_can_access_project_ooo then throws permission denied.
    if (admin) {
      const adminOwned = await getOwnedProjectWithClient(admin, projectId, userId);
      if (adminOwned) return { ...adminOwned, membership_role: "owner" };
    }
    const owned = await getProjectById(projectId, userId);
    return owned ? { ...owned, membership_role: "owner" } : null;
  }

  const supabase = await createSupabaseServerClient();

  async function fetchRow(client: SupabaseClient) {
    const primary = await client.from("projects").select(PROJECT_SELECT).eq("id", projectId).maybeSingle();
    if (primary.error && isMissingForkPackageColumn(primary.error.message)) {
      const fallback = await client
        .from("projects")
        .select(PROJECT_SELECT_CORE)
        .eq("id", projectId)
        .maybeSingle();
      return { data: fallback.data, error: fallback.error };
    }
    return { data: primary.data, error: primary.error };
  }

  let { data, error } = await fetchRow(admin ?? supabase);
  if ((error || !data) && admin) {
    ({ data, error } = await fetchRow(admin));
  }
  if ((error || !data) && !admin) {
    ({ data, error } = await fetchRow(supabase));
  }
  if (error || !data) return null;

  const base = normalizeProjectWithMetaRow(data as unknown as Record<string, unknown>);
  const enrichClient = admin ?? supabase;
  const enriched = await enrichProjectSessionMeta(enrichClient, base, userId);
  return { ...enriched, membership_role: role };
}

export async function deleteProject(projectId: string, ownerId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("projects")
    .delete()
    .eq("id", projectId)
    .eq("owner_id", ownerId);
  if (!error) {
    const { deleteShapeCopiesForProject } = await import("@/lib/db/geometry-training");
    await deleteShapeCopiesForProject(projectId);
  }

  return !error;
}

async function enrichListedProjects(
  supabase: SupabaseClient,
  projects: ProjectWithMeta[],
  userId: string
): Promise<ProjectWithMeta[]> {
  if (projects.length === 0) return [];
  const ids = projects.map((p) => p.id);
  const { data: starRows } = await supabase
    .from("project_stars")
    .select("project_id")
    .eq("user_id", userId)
    .in("project_id", ids);
  const starred = new Set(
    (starRows ?? []).map((r) => String((r as { project_id: string }).project_id))
  );
  const { data: watchRows } = await supabase
    .from("project_watch_subscriptions")
    .select("project_id, level, custom_events")
    .eq("user_id", userId)
    .in("project_id", ids);
  const watchMap = new Map<
    string,
    { level: WatchLevel; custom_events: string[] }
  >();
  for (const r of watchRows ?? []) {
    const row = r as { project_id: string; level: string; custom_events: unknown };
    watchMap.set(row.project_id, {
      level: parseWatchLevel(row.level),
      custom_events: normalizeWatchCustomEvents(row.custom_events),
    });
  }
  return projects.map((p) => {
    const w = watchMap.get(p.id);
    return {
      ...p,
      starred_by_me: starred.has(p.id),
      ...(w
        ? { watch_level: w.level, watch_custom_events: w.custom_events }
        : {}),
    };
  });
}

export async function listProjectsForUser(ownerId: string): Promise<ProjectWithMeta[]> {
  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseServiceRoleClient();

  async function query(client: SupabaseClient, select: string) {
    return client
      .from("projects")
      .select(select)
      .eq("owner_id", ownerId)
      .order("updated_at", { ascending: false });
  }

  let primary = await query(supabase, PROJECT_SELECT);
  // CAD lease requests often have no cookie JWT. Anon cannot execute
  // user_can_access_project_ooo, so fall back to service role for this owner.
  if (
    primary.error &&
    admin &&
    /permission denied|user_can_access_project_ooo/i.test(primary.error.message)
  ) {
    primary = await query(admin, PROJECT_SELECT);
  }

  const fallback =
    primary.error && isMissingForkPackageColumn(primary.error.message)
      ? await query(supabase, PROJECT_SELECT_CORE)
      : primary.error && isMissingCoverColumn(primary.error.message)
        ? await query(
            supabase,
            PROJECT_SELECT_CORE_NO_COVER +
              ", fork_package, fork_credit, fork_license_accepted_at",
          )
        : null;

  let error = fallback?.error ?? primary.error;
  let data = fallback?.data ?? primary.data;

  if (error && admin && /permission denied|user_can_access_project_ooo/i.test(error.message)) {
    const retry = await query(admin, PROJECT_SELECT_CORE);
    error = retry.error;
    data = retry.data;
  }

  if (error) {
    throw new Error(`Failed to list projects: ${error.message}`);
  }

  const rows = (data ?? []) as unknown as Record<string, unknown>[];
  const projects = rows.map(normalizeProjectWithMetaRow);
  const enrichClient = admin ?? supabase;
  return enrichListedProjects(enrichClient, projects, ownerId);
}

/**
 * Owned vaults plus vaults where the user is a project_collaborator.
 * Used by Desk/web so invitees see shared vaults after accept.
 */
export async function listAccessibleProjectsForUser(userId: string): Promise<ProjectWithMeta[]> {
  const supabase = await createSupabaseServerClient();
  const byId = new Map<string, ProjectWithMeta>();

  const owned = await listProjectsForUser(userId);
  for (const p of owned) byId.set(p.id, { ...p, membership_role: "owner" });

  const { data: collabRows, error: collabErr } = await supabase
    .from("project_collaborators")
    .select("project_id, role")
    .eq("user_id", userId);
  if (collabErr) {
    throw new Error(`Failed to list collaborator vaults: ${collabErr.message}`);
  }

  const missingIds = (collabRows ?? [])
    .map((r) => ({
      id: String((r as { project_id: string }).project_id || "").trim(),
      role: String((r as { role?: string }).role || "viewer"),
    }))
    .filter((r) => r.id && !byId.has(r.id));

  if (missingIds.length > 0) {
    const ids = missingIds.map((r) => r.id);
    const admin = createSupabaseServiceRoleClient();
    const client = admin ?? supabase;
    const primary = await client.from("projects").select(PROJECT_SELECT).in("id", ids);
    const fallback =
      primary.error && isMissingForkPackageColumn(primary.error.message)
        ? await client.from("projects").select(PROJECT_SELECT_CORE).in("id", ids)
        : primary.error && isMissingCoverColumn(primary.error.message)
          ? await client
              .from("projects")
              .select(
                PROJECT_SELECT_CORE_NO_COVER +
                  ", fork_package, fork_credit, fork_license_accepted_at",
              )
              .in("id", ids)
          : null;
    const error = fallback?.error ?? primary.error;
    const data = fallback?.data ?? primary.data;
    if (error) {
      throw new Error(`Failed to list shared projects: ${error.message}`);
    }
    const roleById = new Map(missingIds.map((r) => [r.id, r.role]));
    const shared = ((data ?? []) as unknown as Record<string, unknown>[]).map((row) => {
      const p = normalizeProjectWithMetaRow(row);
      return {
        ...p,
        membership_role: roleById.get(p.id) || "viewer",
      };
    });
    const enriched = await enrichListedProjects(supabase, shared, userId);
    for (const p of enriched) byId.set(p.id, p);
  }

  const sorted = [...byId.values()].sort((a, b) =>
    (b.updated_at || "").localeCompare(a.updated_at || ""),
  );
  return attachVaultViewcardCovers(await attachVaultSealSummaries(sorted));
}

/** Vaults the user may fork: own, public/unlisted, or private as collaborator. */
export async function listForkableProjectsForUser(userId: string): Promise<ProjectWithMeta[]> {
  const supabase = await createSupabaseServerClient();
  const byId = new Map<string, ProjectWithMeta>();

  const own = await listProjectsForUser(userId);
  for (const p of own) byId.set(p.id, p);

  const { data: publicRows } = await supabase
    .from("projects")
    .select(PROJECT_SELECT_CORE)
    .in("visibility", ["public", "unlisted"])
    .order("updated_at", { ascending: false })
    .limit(100);
  for (const row of (publicRows ?? []) as unknown as Record<string, unknown>[]) {
    const p = normalizeProjectWithMetaRow(row);
    if (!byId.has(p.id)) byId.set(p.id, p);
  }

  const { data: collabRows, error: collabErr } = await supabase
    .from("project_collaborators")
    .select("project_id")
    .eq("user_id", userId);
  if (!collabErr && collabRows?.length) {
    const ids = collabRows
      .map((r) => String((r as { project_id: string }).project_id))
      .filter((id) => id && !byId.has(id));
    if (ids.length > 0) {
      const { data: shared } = await supabase
        .from("projects")
        .select(PROJECT_SELECT_CORE)
        .in("id", ids);
      for (const row of (shared ?? []) as unknown as Record<string, unknown>[]) {
        const p = normalizeProjectWithMetaRow(row);
        byId.set(p.id, p);
      }
    }
  }

  return [...byId.values()].sort((a, b) =>
    (b.updated_at || "").localeCompare(a.updated_at || ""),
  );
}

async function toggleProjectStarWithClient(
  projectId: string,
  userId: string,
  client: SupabaseClient
): Promise<{ starred: boolean; star_count: number } | null> {
  const { data: src, error: srcErr } = await client
    .from("projects")
    .select("id, owner_id, visibility")
    .eq("id", projectId)
    .maybeSingle();
  if (srcErr || !src) return null;
  const row = src as { id: string; owner_id: string; visibility: string };
  const canStar =
    row.owner_id === userId || row.visibility === "public" || row.visibility === "unlisted";
  if (!canStar) return null;

  const { data: existing, error: exErr } = await client
    .from("project_stars")
    .select("project_id")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .maybeSingle();
  if (exErr) throw new Error(exErr.message);
  const wasStarred = Boolean(existing);

  if (wasStarred) {
    const { error: delErr } = await client
      .from("project_stars")
      .delete()
      .eq("project_id", projectId)
      .eq("user_id", userId);
    if (delErr) throw new Error(delErr.message);
  } else {
    const { error: insErr } = await client
      .from("project_stars")
      .insert({ project_id: projectId, user_id: userId });
    if (insErr) throw new Error(insErr.message);
  }

  const { data: cnt, error: cntErr } = await client
    .from("projects")
    .select("star_count")
    .eq("id", projectId)
    .single();
  if (cntErr) throw new Error(cntErr.message);
  const star_count = typeof cnt?.star_count === "number" ? cnt.star_count : Number(cnt?.star_count ?? 0);
  return { starred: !wasStarred, star_count };
}

function parseToggleStarRpcPayload(rpcData: unknown): { starred: boolean; star_count: number } | null {
  let raw: unknown = rpcData;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw) as unknown;
    } catch {
      return null;
    }
  }
  if (raw == null || typeof raw !== "object") return null;
  const row = raw as { starred?: unknown; star_count?: unknown };
  if (typeof row.starred !== "boolean") return null;
  return {
    starred: row.starred,
    star_count: typeof row.star_count === "number" ? row.star_count : Number(row.star_count ?? 0),
  };
}

/**
 * Toggles star for the verified user id. Order: service role (bypasses RLS, set SUPABASE_SERVICE_ROLE_KEY on the server),
 * then RPC `toggle_project_star`, then user-scoped Supabase client.
 */
export async function toggleProjectStar(
  projectId: string,
  userId: string
): Promise<{ starred: boolean; star_count: number } | null> {
  const admin = createSupabaseServiceRoleClient();
  if (admin) {
    return toggleProjectStarWithClient(projectId, userId, admin);
  }

  const supabase = await createSupabaseServerClient();
  const { data: rpcData, error: rpcError } = await supabase.rpc("toggle_project_star", {
    p_project_id: projectId,
  });

  const parsed = !rpcError ? parseToggleStarRpcPayload(rpcData) : null;
  if (parsed) return parsed;

  if (rpcError) {
    const msg = rpcError.message ?? "";
    const missingFn =
      /toggle_project_star|function .* does not exist|42883|PGRST202/i.test(msg) ||
      rpcError.code === "42883";
    if (!missingFn) {
      throw new Error(msg);
    }
  } else if (rpcData === null || rpcData === undefined) {
    return null;
  }

  return toggleProjectStarWithClient(projectId, userId, supabase);
}

export async function listMyForksOfProject(
  ownerId: string,
  parentProjectId: string
): Promise<ProjectWithMeta[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("projects")
    .select(PROJECT_SELECT_CORE)
    .eq("owner_id", ownerId)
    .eq("fork_parent_id", parentProjectId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as Record<string, unknown>[];
  const projects = rows.map(normalizeProjectWithMetaRow);
  if (projects.length === 0) return [];
  return Promise.all(projects.map((p) => enrichProjectSessionMeta(supabase, p, ownerId)));
}

/** Parent row fields needed to authorize + credit a fork. */
export type ForkParentProject = {
  id: string;
  owner_id: string;
  visibility: string;
  title: string;
  license: string | null;
  slug: string;
  owner_slug: string;
};

const FORK_PARENT_SELECT =
  "id, owner_id, visibility, title, license, slug, owner_slug";

/**
 * Load a fork parent by id. Prefer service role so Explore / public vaults are
 * visible to a different account (user RLS alone can return empty and look like
 * "Vault not found"). Permission is enforced by the caller.
 */
export async function loadForkParentProject(
  parentProjectId: string
): Promise<ForkParentProject | null> {
  const admin = createSupabaseServiceRoleClient();
  if (admin) {
    const { data, error } = await admin
      .from("projects")
      .select(FORK_PARENT_SELECT)
      .eq("id", parentProjectId)
      .maybeSingle();
    if (!error && data) return data as ForkParentProject;
    if (!error && !data) return null;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("projects")
    .select(FORK_PARENT_SELECT)
    .eq("id", parentProjectId)
    .maybeSingle();
  if (error || !data) return null;
  return data as ForkParentProject;
}

export function canUserForkProject(
  row: Pick<ForkParentProject, "owner_id" | "visibility">,
  userId: string,
  role: string
): boolean {
  return (
    row.owner_id === userId ||
    row.visibility === "public" ||
    row.visibility === "unlisted" ||
    role !== "none"
  );
}

export const FORK_PERMISSION_DENIED_MESSAGE =
  "This vault is not shared for forking. Ask the owner to post it on Explore or set the vault public.";

type ExploreShareRow = {
  user_id: string;
  visibility: string;
};

/**
 * Explore share unlocks fork even when the vault stays private.
 * Audience matches Explore feed: public for anyone; followers/friends for that circle.
 */
export async function projectHasForkableExploreShare(
  projectId: string,
  viewerUserId: string
): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;

  const { data, error } = await admin
    .from("esi_profile_moments")
    .select("user_id, visibility")
    .eq("project_id", projectId)
    .in("visibility", ["public", "followers", "friends"])
    .limit(80);

  if (error || !data?.length) return false;

  const rows = data as ExploreShareRow[];
  const byAuthor = new Map<string, Set<string>>();
  for (const row of rows) {
    const authorId = String(row.user_id);
    const vis = String(row.visibility);
    let set = byAuthor.get(authorId);
    if (!set) {
      set = new Set();
      byAuthor.set(authorId, set);
    }
    set.add(vis);
  }

  const { getViewerEdgeState } = await import("@/lib/db/social-edges");

  for (const [authorId, visibilities] of byAuthor) {
    if (authorId === viewerUserId) return true;
    if (visibilities.has("public")) return true;

    const needsFollow = visibilities.has("followers");
    const needsFriend = visibilities.has("friends");
    if (!needsFollow && !needsFriend) continue;

    try {
      const state = await getViewerEdgeState(viewerUserId, authorId);
      const viewerFollowing = state.following;
      const viewerIsFriend = state.stance === "friend";
      if (needsFollow && (viewerFollowing || viewerIsFriend)) return true;
      if (needsFriend && viewerIsFriend) return true;
    } catch {
      /* social edges table missing: only public shares unlock */
    }
  }

  return false;
}

/** Sync vault rules plus Explore-share unlock for private vaults on Explore. */
export async function canUserForkProjectForViewer(
  row: Pick<ForkParentProject, "id" | "owner_id" | "visibility">,
  userId: string,
  role: string
): Promise<boolean> {
  if (canUserForkProject(row, userId, role)) return true;
  return projectHasForkableExploreShare(row.id, userId);
}

export async function createProjectFork(
  user: User,
  parentProjectId: string,
  input: {
    title: string;
    description?: string;
    visibility?: "private" | "unlisted" | "public";
    /** Default: to_point when at_* set, otherwise head. */
    copyScope?: "to_point" | "head";
    atStateId?: string | null;
    atEventId?: string | null;
    /** Required for foreign forks when parent has a real license. */
    licenseAccepted?: boolean;
    /** CAD host tip package (Rhino / etc). Required when parent is Echo-linked. */
    hostPackage?: ForkHostPackageInput | null;
    /** OOO Core vault id for Open Exact (Rhino). Defaults to new Esi project id. */
    childVaultId?: string | null;
  }
): Promise<
  | {
      project: ProjectWithMeta;
      fork: {
        states_copied: number;
        events_copied: number;
        moments_copied: number;
        tip_state_id: string | null;
        tip_event_id: string | null;
        child_vault_id: string | null;
        fork_package: ForkPackage | null;
        open_exact_ready: boolean;
      };
    }
  | { limitReached: true; existing: ProjectWithMeta[] }
  | { error: string }
> {
  const supabase = await createSupabaseServerClient();
  const row = await loadForkParentProject(parentProjectId);
  if (!row) return { error: "Vault not found" };

  const { getProjectRole } = await import("@/lib/db/project-access");
  const role = await getProjectRole(parentProjectId, user.id);
  const isOwner = row.owner_id === user.id;
  const canFork = await canUserForkProjectForViewer(row, user.id, role);
  if (!canFork) return { error: FORK_PERMISSION_DENIED_MESSAGE };

  const {
    licenseRequiresForkAccept,
    licenseSnapshotFromKey,
    buildForkCredit,
    assembleForkPackage,
    validateHostPackageInput,
    isForkPackageOpenExactReady,
  } = await import("@/lib/ooo/fork-package");
  const { resolveForkTipGate, tipHostPackageFromEsiFiles, resolveParentOooVaultId } =
    await import("@/lib/ooo/fork-tip-gate");
  const { env } = await import("@/config/env");

  const foreign = !isOwner;
  const licenseSnap = licenseSnapshotFromKey(row.license);
  if (foreign && licenseRequiresForkAccept(row.license) && !input.licenseAccepted) {
    return {
      error: `Accept the vault license (${licenseSnap?.title ?? row.license}) to fork.`,
    };
  }

  const tipGate = await resolveForkTipGate({
    parentProjectId,
    hostPackage: input.hostPackage,
  });
  if (!tipGate.ok) return { error: tipGate.error };

  let hostPkg = input.hostPackage ?? null;
  if (!hostPkg && tipGate.mode === "esi_tip_file") {
    hostPkg = await tipHostPackageFromEsiFiles(parentProjectId);
    if (!hostPkg) {
      return {
        error:
          "Tip CAD could not be packaged for Open Exact. Re-Seal the tip, then fork again.",
      };
    }
  }
  if (hostPkg) {
    const validated = validateHostPackageInput(hostPkg);
    if (!validated.ok) return { error: validated.error };
    hostPkg = validated.value;
  }

  const title = input.title?.trim();
  if (!title || title.length < 2) {
    return { error: "Vault name is required and must be at least 2 characters" };
  }
  const visibility = input.visibility ?? "private";
  const description =
    input.description?.trim() || `Fork of ${row.title}`;

  const acceptedAt =
    foreign && licenseRequiresForkAccept(row.license)
      ? new Date().toISOString()
      : null;

  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const displayName =
    (typeof meta?.full_name === "string" && meta.full_name) ||
    (typeof meta?.name === "string" && meta.name) ||
    user.email?.split("@")[0] ||
    null;

  const credit = buildForkCredit({
    parentProjectId,
    parentTitle: row.title,
    parentSlug: row.slug,
    parentOwnerSlug: row.owner_slug,
    forkerUserId: user.id,
    forkerDisplayName: displayName,
    licenseKey: row.license,
    appOrigin: env.NEXT_PUBLIC_APP_URL,
  });

  const parentOooVaultId = (await resolveParentOooVaultId(parentProjectId)) ?? parentProjectId;

  if (hostPkg && !hostPkg.parent_vault_id?.trim()) {
    hostPkg = { ...hostPkg, parent_vault_id: parentOooVaultId };
  }

  const created = await createProject(user, {
    title,
    description,
    visibility,
    license: row.license,
    forkParentId: parentProjectId,
  });
  if ("limitReached" in created) return created;

  const hasPoint = Boolean(input.atStateId?.trim() || input.atEventId?.trim());
  const copyScope =
    input.copyScope ?? (hasPoint ? "to_point" : "head");

  const { mintOooVaultId, isCoreStyleVaultId } = await import("@/lib/ooo/vault-bind");
  // Web Explore forks must get a Core-style proj_ id so OooConnect can rejoin the fork vault.
  // Rhino Open Exact already passes a real child_vault_id from Core clone.
  const requestedChildVault = input.childVaultId?.trim() || null;
  const childVaultForCopy =
    requestedChildVault && isCoreStyleVaultId(requestedChildVault)
      ? requestedChildVault
      : mintOooVaultId();

  const { copyProjectMemoryForFork } = await import("@/lib/db/fork-copy");
  const fork = await copyProjectMemoryForFork({
    parentProjectId,
    childProjectId: created.project.id,
    ownerUserId: user.id,
    copyScope,
    atStateId: input.atStateId?.trim() || null,
    atEventId: input.atEventId?.trim() || null,
    childVaultId: childVaultForCopy,
  });

  const childVaultId = fork.child_vault_id ?? childVaultForCopy;
  const parentVaultId = hostPkg?.parent_vault_id?.trim() || parentOooVaultId;

  let forkPackage: ForkPackage | null = null;
  if (hostPkg) {
    forkPackage = assembleForkPackage({
      host: hostPkg,
      parentVaultId: hostPkg.parent_vault_id?.trim() || parentVaultId,
      childVaultId,
      license_snapshot: foreign ? licenseSnap : null,
      credit: foreign ? credit : credit,
      accepted_at: acceptedAt,
    });
    // Always store credit on forks (own + foreign); UI can still show Based on.
    forkPackage.credit = credit;
    if (!isForkPackageOpenExactReady(forkPackage)) {
      // Roll back hollow child
      await deleteProject(created.project.id, user.id);
      return { error: "Fork package incomplete (never hollow). Tip artifact required." };
    }
  }

  const admin = createSupabaseServiceRoleClient();
  const writer = admin ?? supabase;
  const { error: pkgErr } = await writer
    .from("projects")
    .update({
      fork_package: forkPackage,
      fork_credit: credit,
      fork_license_accepted_at: acceptedAt,
      updated_at: new Date().toISOString(),
    })
    .eq("id", created.project.id);
  if (pkgErr && !isMissingForkPackageColumn(pkgErr.message)) {
    // Non-fatal for Open Exact (Core already cloned on Rhino); credit may be missing until migration.
    console.warn("fork_package persist:", pkgErr.message);
  }

  // Child tip pointer so Explore Download unlocks on the fork vault (same CAS tip bytes).
  if (fork.tip_state_id) {
    try {
      const { setProjectTipCadPointer } = await import("@/lib/ooo/tip-cad-pointer");
      let hash = String(hostPkg?.tip_artifact?.content_hash || "")
        .replace(/^sha256:/i, "")
        .trim();
      let byteSize = Number(hostPkg?.tip_artifact?.byte_length || 0);
      let tipName = "tip.3dm";
      if (admin) {
        const { data: tipFile } = await admin
          .from("state_files")
          .select("original_filename, sha256, file_size_bytes")
          .eq("state_id", fork.tip_state_id)
          .eq("artifact_role", "primary")
          .maybeSingle();
        const row = tipFile as {
          original_filename?: string;
          sha256?: string;
          file_size_bytes?: number;
        } | null;
        const n = String(row?.original_filename || "").trim();
        if (n) tipName = n;
        if (!hash) hash = String(row?.sha256 || "").replace(/^sha256:/i, "").trim();
        if (!(byteSize > 0)) byteSize = Number(row?.file_size_bytes || 0);
      }
      if (hash && byteSize > 0) {
        await setProjectTipCadPointer({
          projectId: created.project.id,
          stateId: fork.tip_state_id,
          filename: tipName,
          sha256: hash,
          byteSize,
        });
      }
    } catch (tipPtrErr) {
      console.warn("fork tip pointer:", tipPtrErr);
    }
  }

  const refreshed = await getProjectById(created.project.id, user.id);
  return {
    project: refreshed ?? created.project,
    fork: {
      ...fork,
      fork_package: forkPackage,
      open_exact_ready: Boolean(forkPackage && isForkPackageOpenExactReady(forkPackage)),
    },
  };
}

async function canUserAccessProjectForWatch(
  supabase: SupabaseClient,
  projectId: string,
  userId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("projects")
    .select("owner_id, visibility")
    .eq("id", projectId)
    .maybeSingle();
  if (!data) return false;
  const row = data as { owner_id: string; visibility: string };
  return row.owner_id === userId || row.visibility === "public" || row.visibility === "unlisted";
}

export async function getProjectWatchSubscription(
  projectId: string,
  userId: string
): Promise<{ level: WatchLevel; custom_events: string[] } | null> {
  const supabase = await createSupabaseServerClient();
  const ok = await canUserAccessProjectForWatch(supabase, projectId, userId);
  if (!ok) return null;
  const { data } = await supabase
    .from("project_watch_subscriptions")
    .select("level, custom_events")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) return { level: "participating", custom_events: [] };
  const row = data as { level: string; custom_events: unknown };
  return {
    level: parseWatchLevel(row.level),
    custom_events: normalizeWatchCustomEvents(row.custom_events),
  };
}

export async function upsertProjectWatchSubscription(
  projectId: string,
  userId: string,
  input: { level: WatchLevel; custom_events?: string[] }
): Promise<{ level: WatchLevel; custom_events: string[] } | null> {
  const supabase = await createSupabaseServerClient();
  const ok = await canUserAccessProjectForWatch(supabase, projectId, userId);
  if (!ok) return null;

  const level = input.level;
  let custom_events: string[] = [];
  if (level === "custom") {
    if (input.custom_events !== undefined) {
      custom_events = normalizeWatchCustomEvents(input.custom_events);
    } else {
      const { data: prev } = await supabase
        .from("project_watch_subscriptions")
        .select("custom_events")
        .eq("project_id", projectId)
        .eq("user_id", userId)
        .maybeSingle();
      custom_events = normalizeWatchCustomEvents(
        (prev as { custom_events?: unknown } | null)?.custom_events
      );
    }
  }

  const { error } = await supabase.from("project_watch_subscriptions").upsert(
    {
      project_id: projectId,
      user_id: userId,
      level,
      custom_events,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "project_id,user_id" }
  );
  if (error) throw new Error(error.message);
  return { level, custom_events };
}

export { DESCRIPTION_MAX_WORDS };

