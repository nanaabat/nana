/**
 * Project CRUD for Esi. Used by API routes.
 * Run migrations including 20260305100000_projects_slug_readme_license.sql.
 */

import { createSupabaseServerClient } from "@/lib/db/server";
import { planLimits } from "@/lib/constants/plans";
import { DESCRIPTION_MAX_WORDS } from "@/lib/constants/project-create";
import { ownerSlugFromEmail, ownerSlugFromUserMetadata, slugify } from "@/lib/utils/slug";
import type { PlanSlug } from "@/types/user";
import type { Project, ProjectWithMeta } from "@/types/project";
import type { User } from "@supabase/supabase-js";

const DEFAULT_PLAN: PlanSlug = "free";

const PROJECT_SELECT =
  "id, owner_id, title, description, visibility, created_at, updated_at, slug, owner_slug, license, readme, template_key, last_state_at, state_count, storage_bytes";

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
  };
}

function publicOwnerHandle(user: User): string {
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const fromMeta = ownerSlugFromUserMetadata(meta);
  if (fromMeta !== "user") return fromMeta;
  return ownerSlugFromEmail(user.email);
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
  }
): Promise<{ project: ProjectWithMeta } | { limitReached: true; existing: ProjectWithMeta[] }> {
  const ownerId = user.id;
  const supabase = await createSupabaseServerClient();
  const plan = DEFAULT_PLAN;
  const limit = planLimits[plan].projects;

  const existing = await listProjectsForUser(ownerId);
  if (existing.length >= limit) return { limitReached: true, existing };

  const owner_slug = publicOwnerHandle(user);
  let baseSlug = input.slugOverride?.trim()
    ? slugify(input.slugOverride)
    : slugify(input.title.trim());

  const license = input.license?.trim() || null;
  const readme = input.readme?.trim() || null;
  const template_key =
    input.template_key && input.template_key !== "none" ? input.template_key : null;

  for (let i = 0; i < 20; i++) {
    const slug = i === 0 ? baseSlug : `${baseSlug}-${i + 1}`;
    const { data, error } = await supabase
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
      })
      .select(PROJECT_SELECT)
      .single();

    if (!error && data) {
      return { project: normalizeProjectWithMetaRow(data as Record<string, unknown>) };
    }
    if (error?.code === "23505" || /unique|duplicate/i.test(error?.message ?? "")) {
      continue;
    }
    if (error) throw new Error(error.message);
  }
  throw new Error("Could not allocate a unique project URL slug. Try a different name.");
}

export async function getProjectById(
  projectId: string,
  ownerId: string
): Promise<ProjectWithMeta | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("projects")
    .select(PROJECT_SELECT)
    .eq("id", projectId)
    .eq("owner_id", ownerId)
    .single();

  if (error || !data) return null;
  return normalizeProjectWithMetaRow(data as Record<string, unknown>);
}

export async function deleteProject(projectId: string, ownerId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("projects")
    .delete()
    .eq("id", projectId)
    .eq("owner_id", ownerId);

  return !error;
}

export async function listProjectsForUser(ownerId: string): Promise<ProjectWithMeta[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("projects")
    .select(PROJECT_SELECT)
    .eq("owner_id", ownerId)
    .order("updated_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to list projects: ${error.message}`);
  }

  const rows = (data ?? []) as Record<string, unknown>[];
  return rows.map(normalizeProjectWithMetaRow);
}

export { DESCRIPTION_MAX_WORDS };
