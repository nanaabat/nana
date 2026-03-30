/** Project (world). Shared by UI and API. */

export type Visibility = "private" | "unlisted" | "public";

/** GitHub-style vault notification subscription (see project_watch_subscriptions). */
export type WatchLevel = "participating" | "all" | "ignore" | "custom";

export interface Project {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  visibility: Visibility;
  created_at: string;
  updated_at: string;
  /** URL segment; public path preview: {owner_slug}/{slug} */
  slug: string;
  owner_slug: string;
  license: string | null;
  readme: string | null;
  template_key: string | null;
}

export interface ProjectWithMeta extends Project {
  last_state_at: string | null;
  state_count: number;
  storage_bytes: number;
  /** GitHub-style engagement (see migration 20260329120000_project_engagement). */
  fork_parent_id: string | null;
  star_count: number;
  public_page_visits: number;
  fork_count: number;
  /** Present when the current session user has starred this project. */
  starred_by_me?: boolean;
  /** Current user’s watch level for this vault (from API; default participating if absent). */
  watch_level?: WatchLevel;
  /** When watch_level is custom, which notification channels are enabled. */
  watch_custom_events?: string[];
}
