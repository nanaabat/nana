/** Project (world). Shared by UI and API. */

import type { ForkPackage, ForkPackageCredit } from "@/lib/ooo/fork-package";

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
  /** URL segment; public path: /u/{handle}/{slug} (owner_slug tracks live handle). */
  slug: string;
  owner_slug: string;
  license: string | null;
  readme: string | null;
  template_key: string | null;
}

export interface ProjectWithMeta extends Project {
  last_state_at: string | null;
  state_count: number;
  seal_count?: number;
  seal_days?: { date: string; count: number }[];
  storage_bytes: number;
  /** GitHub-style engagement (see migration 20260329120000_project_engagement). */
  fork_parent_id: string | null;
  star_count: number;
  public_page_visits: number;
  fork_count: number;
  /** ForkPackage snapshot when this vault is a fork (ADR-016). */
  fork_package?: ForkPackage | null;
  /** Based on / Continued by credit for foreign forks. */
  fork_credit?: ForkPackageCredit | null;
  fork_license_accepted_at?: string | null;
  /** Present when the current session user has starred this project. */
  starred_by_me?: boolean;
  /** Current user’s watch level for this vault (from API; default participating if absent). */
  watch_level?: WatchLevel;
  /** When watch_level is custom, which notification channels are enabled. */
  watch_custom_events?: string[];
  /** Owner or collaborator role when listed via accessible vaults APIs. */
  membership_role?: string;
  /** Vault viewcard: last Seal studio still or owner still/video (Universe / desk cards). */
  cover_preview_url?: string | null;
  /** Seal tip / client_event_id for cover_preview_url. */
  cover_record_id?: string | null;
  /** image (default) or video for cover_preview_url. */
  cover_media_kind?: "image" | "video" | null;
  /** Mime for the cover face (e.g. image/jpeg, video/mp4). */
  cover_mime?: string | null;
  /** Vaultverse world category. */
  vault_world?: string | null;
  /** Public share taps (Verse / Vaultverse ranking). */
  share_count?: number;
  /** Trace comments on this vault. */
  trace_count?: number;
}

