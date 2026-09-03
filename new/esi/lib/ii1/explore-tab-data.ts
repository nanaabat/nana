import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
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

export function loadExploreTabProfile(): Promise<ExploreTabProfile> {
  if (!profilePromise) {
    profilePromise = fetch("/api/profile", { credentials: "include" })
      .then(async (res) => {
        if (!res.ok) {
          return { signedIn: false, handle: null, avatarUrl: null, public: null };
        }
        const data = (await res.json()) as { public?: PublicProfile };
        const pub = data.public ?? null;
        const handle = pub?.handle?.trim() || null;
        return {
          signedIn: true,
          handle,
          avatarUrl: sanitizeAvatarUrl(pub?.avatarUrl) ?? pub?.avatarUrl ?? null,
          public:
            pub && handle
              ? { ...pub, handle, avatarUrl: sanitizeAvatarUrl(pub.avatarUrl) ?? pub.avatarUrl }
              : pub,
        };
      })
      .catch(() => ({ signedIn: false, handle: null, avatarUrl: null, public: null }));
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
