import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import type { PublicProjectSummary } from "@/lib/portfolio/build-public-feed";
import type { SocialCounts } from "@/lib/social/relationship-types";
import type { ProfileMoment, PublicProfile } from "@/types/profile";

/**
 * Shared fetches for Instagram-style tab rooms.
 * Home and Chronicle both need the feed; Profile / Line need the viewer.
 * One in-flight promise per resource so idle warm + first paint share bytes.
 */

export type ExploreTabProfile = {
  signedIn: boolean;
  handle: string | null;
  avatarUrl: string | null;
  public: PublicProfile | null;
  pinnedProjectIds: string[];
  projects: PublicProjectSummary[];
  socialCounts: SocialCounts;
};

const EMPTY_SOCIAL: SocialCounts = {
  friends: 0,
  haters: 0,
  lovers: 0,
  followers: 0,
  following: 0,
};

let feedPromise: Promise<ExploreFeedItem[]> | null = null;
let profilePromise: Promise<ExploreTabProfile> | null = null;
let momentsPromise: Promise<ProfileMoment[]> | null = null;

export function loadExploreTabFeed(): Promise<ExploreFeedItem[]> {
  if (!feedPromise) {
    feedPromise = fetch("/api/explore/feed?limit=48", { credentials: "include" })
      .then(async (res) => {
        if (!res.ok) return [];
        const data = (await res.json()) as { items?: ExploreFeedItem[] };
        return data.items ?? [];
      })
      .catch(() => []);
  }
  return feedPromise;
}

function mapProjectsPayload(raw: unknown): PublicProjectSummary[] {
  if (!Array.isArray(raw)) return [];
  const out: PublicProjectSummary[] = [];
  for (const row of raw) {
    const r = row as Record<string, unknown>;
    const role = String(r.membership_role || "owner");
    if (role && role !== "owner") continue;
    const id = String(r.id || "");
    if (!id) continue;
    const visibilityRaw = String(r.visibility || "private");
    const visibility: NonNullable<PublicProjectSummary["visibility"]> =
      visibilityRaw === "public" || visibilityRaw === "unlisted" || visibilityRaw === "private"
        ? visibilityRaw
        : "private";
    out.push({
      id,
      title: String(r.title || ""),
      slug: String(r.slug || r.title || ""),
      state_count: Number(r.state_count ?? 0),
      last_state_at: r.last_state_at ? String(r.last_state_at) : null,
      visibility,
      forkParentId: r.fork_parent_id != null ? String(r.fork_parent_id) : null,
      forkCount: r.fork_count != null ? Number(r.fork_count) : 0,
      fork_count: r.fork_count != null ? Number(r.fork_count) : 0,
      star_count: r.star_count != null ? Number(r.star_count) : 0,
      share_count: r.share_count != null ? Number(r.share_count) : 0,
      trace_count: r.trace_count != null ? Number(r.trace_count) : 0,
      public_page_visits: r.public_page_visits != null ? Number(r.public_page_visits) : 0,
      cover_preview_url:
        r.cover_preview_url != null ? String(r.cover_preview_url).trim() || null : null,
      cover_media_kind:
        r.cover_media_kind === "video" ? "video" : r.cover_media_kind === "image" ? "image" : null,
      cover_mime: r.cover_mime != null ? String(r.cover_mime).trim() || null : null,
    });
  }
  return out;
}

function mapSocialCounts(raw: unknown): SocialCounts {
  const c = (raw ?? {}) as Partial<SocialCounts>;
  return {
    friends: Number(c.friends) || 0,
    haters: Number(c.haters) || 0,
    lovers: Number(c.lovers) || 0,
    followers: Number(c.followers) || 0,
    following: Number(c.following) || 0,
  };
}

async function fetchSocialCounts(handle: string | null): Promise<SocialCounts> {
  if (!handle?.trim()) return EMPTY_SOCIAL;
  try {
    const res = await fetch(`/api/social/${encodeURIComponent(handle)}/counts`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return EMPTY_SOCIAL;
    const data = (await res.json()) as { counts?: unknown };
    return mapSocialCounts(data.counts);
  } catch {
    return EMPTY_SOCIAL;
  }
}

export function loadExploreTabProfile(): Promise<ExploreTabProfile> {
  if (!profilePromise) {
    profilePromise = Promise.all([
      fetch("/api/profile", { credentials: "include" }).then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as {
          public?: PublicProfile;
          private?: { pinnedProjectIds?: string[] };
        };
      }),
      fetch("/api/projects", { credentials: "include" }).then(async (res) => {
        if (!res.ok) return [];
        const data = await res.json();
        return mapProjectsPayload(Array.isArray(data) ? data : (data as { projects?: unknown }).projects);
      }),
    ])
      .then(async ([profileData, projects]) => {
        if (!profileData) {
          return {
            signedIn: false,
            handle: null,
            avatarUrl: null,
            public: null,
            pinnedProjectIds: [],
            projects: [],
            socialCounts: EMPTY_SOCIAL,
          };
        }
        const pub = profileData.public ?? null;
        const handle = pub?.handle?.trim() || null;
        const pinnedProjectIds = Array.isArray(profileData.private?.pinnedProjectIds)
          ? profileData.private!.pinnedProjectIds!.map(String)
          : [];
        const socialCounts = await fetchSocialCounts(handle);
        return {
          signedIn: true,
          handle,
          avatarUrl: sanitizeAvatarUrl(pub?.avatarUrl) ?? pub?.avatarUrl ?? null,
          public:
            pub && handle
              ? { ...pub, handle, avatarUrl: sanitizeAvatarUrl(pub.avatarUrl) ?? pub.avatarUrl }
              : pub,
          pinnedProjectIds,
          projects,
          socialCounts,
        };
      })
      .catch(() => ({
        signedIn: false,
        handle: null,
        avatarUrl: null,
        public: null,
        pinnedProjectIds: [],
        projects: [],
        socialCounts: EMPTY_SOCIAL,
      }));
  }
  return profilePromise;
}

export function loadExploreTabMoments(): Promise<ProfileMoment[]> {
  if (!momentsPromise) {
    momentsPromise = fetch("/api/moments", { credentials: "include" })
      .then(async (res) => {
        if (!res.ok) return [];
        const data = (await res.json()) as { moments?: ProfileMoment[] };
        return data.moments ?? [];
      })
      .catch(() => []);
  }
  return momentsPromise;
}

/** Kick Home / Profile / Line / Chronicle network before the user taps. */
export function prefetchExploreTabData(): void {
  void loadExploreTabFeed();
  void loadExploreTabProfile();
  void loadExploreTabMoments();
}

export function scheduleExploreTabIdle(fn: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const ric = window.requestIdleCallback?.bind(window);
  if (typeof ric === "function") {
    const id = ric(fn, { timeout: 1400 });
    return () => window.cancelIdleCallback?.(id);
  }
  const t = window.setTimeout(fn, 180);
  return () => window.clearTimeout(t);
}
