import { ESI_CHANGELOG, type ChangelogEntry } from "@/lib/copy/changelog";
import { TEAM_THOUGHTS, type TeamThoughtItem } from "@/lib/copy/team-thoughts";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type ChangelogRow = ChangelogEntry & {
  id: string;
  published: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
};

export type TeamNewsRow = TeamThoughtItem & {
  id: string;
  published: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
};

function isMissingTable(message: string): boolean {
  return /esi_changelog_entries|esi_team_news_entries|relation|does not exist/i.test(message);
}

function linesToJson(lines: string[] | undefined): string[] {
  return (lines ?? []).map((l) => l.trim()).filter(Boolean).slice(0, 40);
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function normalizeSlug(input: string): string | null {
  const slug = slugify(input);
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  return slug;
}

function rowToChangelog(row: Record<string, unknown>): ChangelogRow {
  return {
    id: String(row.id),
    slug: String(row.slug),
    era: String(row.era),
    date: String(row.date).slice(0, 10),
    dateLabel: String(row.date_label),
    title: String(row.title),
    teaser: String(row.teaser ?? ""),
    whatItIs: String(row.what_it_is ?? ""),
    howToUse: Array.isArray(row.how_to_use)
      ? row.how_to_use.map(String)
      : [],
    published: Boolean(row.published),
    sort_order: Number(row.sort_order ?? 0),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    published_at: row.published_at ? String(row.published_at) : null,
  };
}

function rowToTeamNews(row: Record<string, unknown>): TeamNewsRow {
  const building = row.building;
  return {
    id: String(row.id),
    slug: String(row.slug),
    tag: String(row.tag),
    date: String(row.date).slice(0, 10),
    dateLabel: String(row.date_label),
    title: String(row.title),
    teaser: String(row.teaser ?? ""),
    thoughts: Array.isArray(row.thoughts) ? row.thoughts.map(String) : [],
    building: Array.isArray(building) ? building.map(String) : undefined,
    community: row.community ? String(row.community) : undefined,
    published: Boolean(row.published),
    sort_order: Number(row.sort_order ?? 0),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    published_at: row.published_at ? String(row.published_at) : null,
  };
}

function sortByDateDesc<T extends { date: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => b.date.localeCompare(a.date));
}

function mergeChangelog(dbPublished: ChangelogEntry[], staticItems: readonly ChangelogEntry[]): ChangelogEntry[] {
  const overridden = new Set(dbPublished.map((item) => item.slug));
  return sortByDateDesc([
    ...dbPublished,
    ...staticItems.filter((item) => !overridden.has(item.slug)),
  ]);
}

function mergeTeamNews(dbPublished: TeamThoughtItem[], staticItems: readonly TeamThoughtItem[]): TeamThoughtItem[] {
  const overridden = new Set(dbPublished.map((item) => item.slug));
  return sortByDateDesc([
    ...dbPublished,
    ...staticItems.filter((item) => !overridden.has(item.slug)),
  ]);
}

function logTeamContentError(label: string, err: unknown): void {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[${label}]`, message.slice(0, 240));
}

const TEAM_CONTENT_DB_TIMEOUT_MS = 8_000;

async function withDbTimeout<T>(label: string, query: PromiseLike<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${TEAM_CONTENT_DB_TIMEOUT_MS}ms`)),
      TEAM_CONTENT_DB_TIMEOUT_MS,
    );
  });
  try {
    return await Promise.race([Promise.resolve(query), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function fetchPublishedChangelog(): Promise<ChangelogEntry[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return sortByDateDesc([...ESI_CHANGELOG]);

  try {
    const { data, error } = await withDbTimeout(
      "fetchPublishedChangelog",
      admin
        .from("esi_changelog_entries")
        .select("*")
        .eq("published", true)
        .order("date", { ascending: false }),
    );

    if (error) {
      if (isMissingTable(error.message)) return sortByDateDesc([...ESI_CHANGELOG]);
      logTeamContentError("fetchPublishedChangelog", error);
      return sortByDateDesc([...ESI_CHANGELOG]);
    }

    const published = (data ?? []).map((row) => rowToChangelog(row));
    return mergeChangelog(published, ESI_CHANGELOG);
  } catch (err) {
    logTeamContentError("fetchPublishedChangelog", err);
    return sortByDateDesc([...ESI_CHANGELOG]);
  }
}

export async function fetchPublishedTeamNews(): Promise<TeamThoughtItem[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return sortByDateDesc([...TEAM_THOUGHTS]);

  try {
    const { data, error } = await withDbTimeout(
      "fetchPublishedTeamNews",
      admin
        .from("esi_team_news_entries")
        .select("*")
        .eq("published", true)
        .order("date", { ascending: false }),
    );

    if (error) {
      if (isMissingTable(error.message)) return sortByDateDesc([...TEAM_THOUGHTS]);
      logTeamContentError("fetchPublishedTeamNews", error);
      return sortByDateDesc([...TEAM_THOUGHTS]);
    }

    const published = (data ?? []).map((row) => rowToTeamNews(row));
    return mergeTeamNews(published, TEAM_THOUGHTS);
  } catch (err) {
    logTeamContentError("fetchPublishedTeamNews", err);
    return sortByDateDesc([...TEAM_THOUGHTS]);
  }
}

export async function fetchChangelogBySlug(slug: string): Promise<ChangelogEntry | undefined> {
  const admin = createSupabaseServiceRoleClient();
  if (admin) {
    try {
      const { data, error } = await withDbTimeout(
        "fetchChangelogBySlug",
        admin
          .from("esi_changelog_entries")
          .select("*")
          .eq("slug", slug)
          .eq("published", true)
          .maybeSingle(),
      );

      if (!error && data) return rowToChangelog(data);
      if (error && !isMissingTable(error.message)) {
        logTeamContentError("fetchChangelogBySlug", error);
      }
    } catch (err) {
      logTeamContentError("fetchChangelogBySlug", err);
    }
  }

  return ESI_CHANGELOG.find((item) => item.slug === slug);
}

export async function fetchTeamNewsBySlug(slug: string): Promise<TeamThoughtItem | undefined> {
  const admin = createSupabaseServiceRoleClient();
  if (admin) {
    try {
      const { data, error } = await withDbTimeout(
        "fetchTeamNewsBySlug",
        admin
          .from("esi_team_news_entries")
          .select("*")
          .eq("slug", slug)
          .eq("published", true)
          .maybeSingle(),
      );

      if (!error && data) return rowToTeamNews(data);
      if (error && !isMissingTable(error.message)) {
        logTeamContentError("fetchTeamNewsBySlug", error);
      }
    } catch (err) {
      logTeamContentError("fetchTeamNewsBySlug", err);
    }
  }

  return TEAM_THOUGHTS.find((item) => item.slug === slug);
}

export async function fetchAllChangelogSlugs(): Promise<string[]> {
  const items = await fetchPublishedChangelog();
  return items.map((item) => item.slug);
}

export async function fetchAllTeamNewsSlugs(): Promise<string[]> {
  const items = await fetchPublishedTeamNews();
  return items.map((item) => item.slug);
}

export async function fetchAdminChangelog(): Promise<ChangelogRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("esi_changelog_entries")
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => rowToChangelog(row));
}

export async function fetchAdminTeamNews(): Promise<TeamNewsRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("esi_team_news_entries")
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => rowToTeamNews(row));
}

export type ChangelogInput = {
  slug: string;
  era: string;
  date: string;
  date_label: string;
  title: string;
  teaser?: string;
  what_it_is?: string;
  how_to_use?: string[];
  published?: boolean;
  sort_order?: number;
};

export type TeamNewsInput = {
  slug: string;
  tag: string;
  date: string;
  date_label: string;
  title: string;
  teaser?: string;
  thoughts?: string[];
  building?: string[];
  community?: string;
  published?: boolean;
  sort_order?: number;
};

export async function createChangelogEntry(
  input: ChangelogInput,
  userId: string
): Promise<ChangelogRow> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const slug = normalizeSlug(input.slug);
  if (!slug) throw new Error("Invalid slug");

  const published = Boolean(input.published);
  const { data, error } = await admin
    .from("esi_changelog_entries")
    .insert({
      slug,
      era: input.era.slice(0, 32),
      date: input.date,
      date_label: input.date_label.slice(0, 64),
      title: input.title.slice(0, 200),
      teaser: (input.teaser ?? "").slice(0, 500),
      what_it_is: (input.what_it_is ?? "").slice(0, 4000),
      how_to_use: linesToJson(input.how_to_use),
      published,
      sort_order: input.sort_order ?? 0,
      created_by: userId,
      published_at: published ? new Date().toISOString() : null,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return rowToChangelog(data);
}

export async function updateChangelogEntry(
  id: string,
  input: Partial<ChangelogInput>
): Promise<ChangelogRow> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.slug != null) {
    const slug = normalizeSlug(input.slug);
    if (!slug) throw new Error("Invalid slug");
    patch.slug = slug;
  }
  if (input.era != null) patch.era = input.era.slice(0, 32);
  if (input.date != null) patch.date = input.date;
  if (input.date_label != null) patch.date_label = input.date_label.slice(0, 64);
  if (input.title != null) patch.title = input.title.slice(0, 200);
  if (input.teaser != null) patch.teaser = input.teaser.slice(0, 500);
  if (input.what_it_is != null) patch.what_it_is = input.what_it_is.slice(0, 4000);
  if (input.how_to_use != null) patch.how_to_use = linesToJson(input.how_to_use);
  if (input.sort_order != null) patch.sort_order = input.sort_order;
  if (input.published != null) {
    patch.published = input.published;
    patch.published_at = input.published ? new Date().toISOString() : null;
  }

  const { data, error } = await admin
    .from("esi_changelog_entries")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return rowToChangelog(data);
}

export async function deleteChangelogEntry(id: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const { error } = await admin.from("esi_changelog_entries").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function createTeamNewsEntry(
  input: TeamNewsInput,
  userId: string
): Promise<TeamNewsRow> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const slug = normalizeSlug(input.slug);
  if (!slug) throw new Error("Invalid slug");

  const published = Boolean(input.published);
  const building = linesToJson(input.building);
  const { data, error } = await admin
    .from("esi_team_news_entries")
    .insert({
      slug,
      tag: input.tag.slice(0, 32),
      date: input.date,
      date_label: input.date_label.slice(0, 64),
      title: input.title.slice(0, 200),
      teaser: (input.teaser ?? "").slice(0, 500),
      thoughts: linesToJson(input.thoughts),
      building: building.length > 0 ? building : null,
      community: input.community?.slice(0, 1000) ?? null,
      published,
      sort_order: input.sort_order ?? 0,
      created_by: userId,
      published_at: published ? new Date().toISOString() : null,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return rowToTeamNews(data);
}

export async function updateTeamNewsEntry(
  id: string,
  input: Partial<TeamNewsInput>
): Promise<TeamNewsRow> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.slug != null) {
    const slug = normalizeSlug(input.slug);
    if (!slug) throw new Error("Invalid slug");
    patch.slug = slug;
  }
  if (input.tag != null) patch.tag = input.tag.slice(0, 32);
  if (input.date != null) patch.date = input.date;
  if (input.date_label != null) patch.date_label = input.date_label.slice(0, 64);
  if (input.title != null) patch.title = input.title.slice(0, 200);
  if (input.teaser != null) patch.teaser = input.teaser.slice(0, 500);
  if (input.thoughts != null) patch.thoughts = linesToJson(input.thoughts);
  if (input.building != null) {
    const building = linesToJson(input.building);
    patch.building = building.length > 0 ? building : null;
  }
  if (input.community !== undefined) patch.community = input.community?.slice(0, 1000) ?? null;
  if (input.sort_order != null) patch.sort_order = input.sort_order;
  if (input.published != null) {
    patch.published = input.published;
    patch.published_at = input.published ? new Date().toISOString() : null;
  }

  const { data, error } = await admin
    .from("esi_team_news_entries")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return rowToTeamNews(data);
}

export async function deleteTeamNewsEntry(id: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const { error } = await admin.from("esi_team_news_entries").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function seedBundledChangelog(userId: string): Promise<number> {
  const existing = await fetchAdminChangelog();
  const existingSlugs = new Set(existing.map((row) => row.slug));
  let created = 0;

  for (const item of ESI_CHANGELOG) {
    if (existingSlugs.has(item.slug)) continue;
    await createChangelogEntry(
      {
        slug: item.slug,
        era: item.era,
        date: item.date,
        date_label: item.dateLabel,
        title: item.title,
        teaser: item.teaser,
        what_it_is: item.whatItIs,
        how_to_use: [...item.howToUse],
        published: true,
      },
      userId
    );
    created += 1;
  }

  return created;
}

export async function seedBundledTeamNews(userId: string): Promise<number> {
  const existing = await fetchAdminTeamNews();
  const existingSlugs = new Set(existing.map((row) => row.slug));
  let created = 0;

  for (const item of TEAM_THOUGHTS) {
    if (existingSlugs.has(item.slug)) continue;
    await createTeamNewsEntry(
      {
        slug: item.slug,
        tag: item.tag,
        date: item.date,
        date_label: item.dateLabel,
        title: item.title,
        teaser: item.teaser,
        thoughts: [...item.thoughts],
        building: item.building ? [...item.building] : undefined,
        community: item.community,
        published: true,
      },
      userId
    );
    created += 1;
  }

  return created;
}
