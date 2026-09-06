import type { ProjectWithMeta } from "@/types/project";
import { slugify } from "@/lib/utils/slug";

const STORAGE_KEY = "esi.projects.v1";

function safeParse(json: string | null): unknown {
  if (!json) return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function normalizeStoredProject(x: unknown): ProjectWithMeta | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  if (
    typeof o.id !== "string" ||
    typeof o.owner_id !== "string" ||
    typeof o.title !== "string"
  ) {
    return null;
  }
  if (
    o.visibility !== "private" &&
    o.visibility !== "unlisted" &&
    o.visibility !== "public"
  ) {
    return null;
  }
  if (
    typeof o.created_at !== "string" ||
    typeof o.updated_at !== "string" ||
    typeof o.state_count !== "number" ||
    typeof o.storage_bytes !== "number"
  ) {
    return null;
  }
  const title = o.title as string;
  const slug =
    typeof o.slug === "string" && o.slug.trim() ? o.slug : slugify(title);
  const owner_slug =
    typeof o.owner_slug === "string" && o.owner_slug.trim()
      ? o.owner_slug
      : "demo";
  return {
    id: o.id,
    owner_id: o.owner_id,
    title,
    description: typeof o.description === "string" ? o.description : null,
    visibility: o.visibility,
    created_at: o.created_at,
    updated_at: o.updated_at,
    slug,
    owner_slug,
    license: typeof o.license === "string" ? o.license : null,
    readme: typeof o.readme === "string" ? o.readme : null,
    template_key: typeof o.template_key === "string" ? o.template_key : null,
    last_state_at:
      o.last_state_at === null || typeof o.last_state_at === "string"
        ? o.last_state_at
        : null,
    state_count: o.state_count,
    storage_bytes: o.storage_bytes,
    fork_parent_id: typeof o.fork_parent_id === "string" ? o.fork_parent_id : null,
    star_count: typeof o.star_count === "number" ? o.star_count : 0,
    public_page_visits: typeof o.public_page_visits === "number" ? o.public_page_visits : 0,
    fork_count: typeof o.fork_count === "number" ? o.fork_count : 0,
    starred_by_me: typeof o.starred_by_me === "boolean" ? o.starred_by_me : undefined,
    watch_level:
      o.watch_level === "participating" ||
      o.watch_level === "all" ||
      o.watch_level === "ignore" ||
      o.watch_level === "custom"
        ? o.watch_level
        : undefined,
    watch_custom_events: Array.isArray(o.watch_custom_events)
      ? o.watch_custom_events.map((x) => String(x))
      : undefined,
    cover_preview_url:
      typeof o.cover_preview_url === "string" && o.cover_preview_url.trim()
        ? o.cover_preview_url.trim()
        : o.cover_preview_url === null
          ? null
          : undefined,
    cover_record_id:
      typeof o.cover_record_id === "string" && o.cover_record_id.trim()
        ? o.cover_record_id.trim()
        : o.cover_record_id === null
          ? null
          : undefined,
  };
}

export function loadProjectsFromStorage(): ProjectWithMeta[] {
  if (typeof window === "undefined") return [];
  const parsed = safeParse(window.localStorage.getItem(STORAGE_KEY));
  if (!Array.isArray(parsed)) return [];
  return parsed
    .map(normalizeStoredProject)
    .filter((p): p is ProjectWithMeta => p != null);
}

export function saveProjectsToStorage(projects: ProjectWithMeta[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return (crypto as Crypto).randomUUID();
  }
  return `proj_${Math.random().toString(16).slice(2)}_${Date.now()}`;
}

export function createLocalProject(input: {
  owner_id?: string;
  title: string;
  description?: string;
  visibility?: "private" | "unlisted" | "public";
  slug?: string;
  owner_slug?: string;
  license?: string | null;
  readme?: string | null;
  template_key?: string | null;
}): ProjectWithMeta {
  const now = new Date().toISOString();
  const title = input.title.trim();
  const slug = input.slug?.trim()
    ? slugify(input.slug)
    : slugify(title);
  const owner_slug = input.owner_slug?.trim()
    ? slugify(input.owner_slug, 40)
    : "demo";
  return {
    id: newId(),
    owner_id: input.owner_id ?? "demo",
    title,
    description: input.description?.trim() || null,
    visibility: input.visibility ?? "private",
    created_at: now,
    updated_at: now,
    slug,
    owner_slug,
    license: input.license ?? null,
    readme: input.readme ?? null,
    template_key: input.template_key ?? null,
    last_state_at: null,
    state_count: 0,
    storage_bytes: 0,
    fork_parent_id: null,
    star_count: 0,
    public_page_visits: 0,
    fork_count: 0,
    starred_by_me: false,
  };
}

