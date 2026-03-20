/** Project (world). Shared by UI and API. */

export type Visibility = "private" | "unlisted" | "public";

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
}
