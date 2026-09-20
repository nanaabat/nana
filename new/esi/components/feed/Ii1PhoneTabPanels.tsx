"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExploreTimeMachineFeed } from "@/components/explore/ExploreTimeMachineFeed";
import { Ii1ExploreSearch } from "@/components/explore/Ii1ExploreSearch";
import { Ii1ChronicleReels } from "@/components/feed/Ii1ChronicleReels";
import { Ii1CreatePost } from "@/components/feed/Ii1CreatePost";
import { Ii1LineSurface } from "@/components/feed/Ii1LineSurface";
import { Ii1PhoneHomePulsePanel } from "@/components/feed/Ii1PhoneHomePulsePanel";
import { Ii1ProfileView } from "@/components/feed/Ii1ProfileView";
import { VaultFaceMedia } from "@/components/projects/VaultFaceMedia";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { closePhoneStackRoom } from "@/lib/nav/phone-pager-ui";
import {
  loadExploreTabFeed,
  loadExploreTabMoments,
  loadExploreTabProfile,
} from "@/lib/ii1/explore-tab-data";
import { exploreItemsToChronicleMoments } from "@/lib/morpho/chronicle-reels";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import type { ProfileMoment, PublicProfile } from "@/types/profile";
import {
  ii1PersonHref,
  vaultverseVaultEntryHref,
  vaultverseVousHref,
} from "@/lib/vaultverse/profile-href";

/**
 * Client rooms for tabs that were not the landing RSC route.
 * Data is shared with idle prefetch so a tap shows that room's exact feed, not a spinner.
 */

export function Ii1PhoneSearchPanel() {
  return <Ii1ExploreSearch />;
}

type VaultPill = {
  id: string;
  title: string;
  slug: string;
  owner_handle: string;
  cover_preview_url?: string | null;
  cover_media_kind?: "image" | "video" | null;
  state_count: number;
};

type HomeChip = "vaults" | "ladder" | "pulse";

export function Ii1PhoneHomePanel() {
  const router = useRouter();
  const [items, setItems] = useState<ExploreFeedItem[] | null>(null);
  const [viewerHandle, setViewerHandle] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [vaultPills, setVaultPills] = useState<VaultPill[]>([]);
  const [vaultsReady, setVaultsReady] = useState(false);
  const [chip, setChip] = useState<HomeChip>("vaults");

  useEffect(() => {
    let cancelled = false;
    // Content first: paint vault masonry immediately; Ladder feed can lag.
    void fetch("/api/vaultverse/search?mode=trending", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((vv) => {
        if (cancelled) return;
        const vaults = (vv as { vaults?: VaultPill[] } | null)?.vaults;
        if (Array.isArray(vaults)) setVaultPills(vaults.slice(0, 36));
        setVaultsReady(true);
      });
    void Promise.all([loadExploreTabFeed(), loadExploreTabProfile()]).then(([feed, profile]) => {
      if (cancelled) return;
      setItems(feed);
      setSignedIn(profile.signedIn);
      setViewerHandle(profile.handle);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!vaultsReady && !items) {
    return (
      <div className="ii1-phone-tab-panel__loading" aria-busy>
        Loading…
      </div>
    );
  }

  return (
    <div className="ii1-phone-home">
      <div className="ii1-phone-home__chips" role="tablist" aria-label="Home">
        <button
          type="button"
          role="tab"
          aria-selected={chip === "vaults"}
          className={`ii1-phone-home__chip${chip === "vaults" ? " is-active" : ""}`}
          onClick={() => setChip("vaults")}
        >
          Vaults
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={chip === "ladder"}
          className={`ii1-phone-home__chip${chip === "ladder" ? " is-active" : ""}`}
          onClick={() => setChip("ladder")}
        >
          Ladder
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={chip === "pulse"}
          className={`ii1-phone-home__chip${chip === "pulse" ? " is-active" : ""}`}
          onClick={() => setChip("pulse")}
        >
          Pulse
        </button>
        <Link href={vaultverseVousHref(typeof window !== "undefined" ? window.location.hostname : null)} className="ii1-phone-home__chip-link">
          Vous
        </Link>
      </div>

      {chip === "pulse" ? (
        <Ii1PhoneHomePulsePanel handle={signedIn ? viewerHandle : null} />
      ) : chip === "vaults" ? (
        <section className="ii1-phone-home__vaults" aria-label="Vaults">
          {vaultPills.length > 0 ? (
            <div className="ii1-phone-home__pills">
              {vaultPills.map((v, i) => {
                const href = vaultverseVaultEntryHref({
                  handle: v.owner_handle,
                  vaultId: v.id,
                  slug: v.slug,
                  visibility: "public",
                  host: typeof window !== "undefined" ? window.location.hostname : null,
                });
                return (
                  <article
                    key={v.id}
                    className={`ii1-phone-home__pill ii1-phone-home__pill--h${(i % 3) + 1}`}
                  >
                    <div
                      className="ii1-phone-home__pill-cover"
                      role="link"
                      tabIndex={0}
                      aria-label={v.title}
                      onClick={() => router.push(href)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          router.push(href);
                        }
                      }}
                    >
                      {v.cover_preview_url ? (
                        <VaultFaceMedia
                          src={v.cover_preview_url}
                          kind={v.cover_media_kind}
                          className="ii1-phone-home__pill-media"
                          videoClassName="ii1-phone-home__pill-media"
                          playInView
                        />
                      ) : (
                        <span className="ii1-phone-home__pill-empty">Seal</span>
                      )}
                    </div>
                    <div className="ii1-phone-home__pill-row">
                      <Link href={href} className="ii1-phone-home__pill-title">
                        {v.title}
                      </Link>
                      <details className="ii1-phone-home__pill-menu">
                        <summary
                          className="ii1-phone-home__pill-more"
                          aria-label={`${v.title} options`}
                        >
                          ···
                        </summary>
                        <div className="ii1-phone-home__pill-menu-panel" role="menu">
                          <Link href={href} role="menuitem">
                            Open vault
                          </Link>
                          <Link
                            href={ii1PersonHref(
                              v.owner_handle,
                              typeof window !== "undefined" ? window.location.hostname : null,
                            )}
                            role="menuitem"
                          >
                            @{v.owner_handle}
                          </Link>
                        </div>
                      </details>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : vaultsReady ? (
            <p className="ii1-phone-home__vaults-empty">Public vaults will land here.</p>
          ) : (
            <p className="ii1-phone-tab-panel__loading" aria-busy>
              Loading vaults…
            </p>
          )}
        </section>
      ) : items ? (
        <ExploreTimeMachineFeed
          items={items}
          viewerHandle={viewerHandle}
          viewerSignedIn={signedIn}
          feedScope="all"
        />
      ) : (
        <p className="ii1-phone-tab-panel__loading" aria-busy>
          Loading Ladder…
        </p>
      )}
    </div>
  );
}

export function Ii1PhoneChroniclePanel() {
  const [posts, setPosts] = useState<ReturnType<typeof momentsToIi1Posts> | null>(null);
  const [viewerHandle, setViewerHandle] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadExploreTabFeed(), loadExploreTabProfile()]).then(([feed, profile]) => {
      if (cancelled) return;
      const moments = exploreItemsToChronicleMoments(feed, 48);
      setPosts(momentsToIi1Posts(moments));
      setSignedIn(profile.signedIn);
      setViewerHandle(profile.handle);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!posts) {
    return (
      <div className="ii1-phone-tab-panel__loading" aria-busy>
        Loading Chronicle…
      </div>
    );
  }

  return (
    <Ii1ChronicleReels
      posts={posts}
      viewerHandle={viewerHandle}
      viewerSignedIn={signedIn}
    />
  );
}

export function Ii1PhoneLinePanel() {
  const [state, setState] = useState<
    | { status: "loading" }
    | { status: "anon" }
    | { status: "ready"; handle: string; avatarUrl: string | null }
  >({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    void loadExploreTabProfile().then((profile) => {
      if (cancelled) return;
      if (!profile.signedIn || !profile.handle) {
        setState({ status: "anon" });
        return;
      }
      setState({
        status: "ready",
        handle: profile.handle,
        avatarUrl: profile.avatarUrl,
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === "loading") {
    return (
      <div className="ii1-phone-tab-panel__loading" aria-busy>
        Loading Line…
      </div>
    );
  }

  if (state.status === "anon") {
    return (
      <div className="ii1-profile ii1-profile--setup">
        <h1 className="ii1-profile__setup-title">Line</h1>
        <p className="ii1-profile__setup-lede">Sign in to open Ladder, Yours, Worlds, and Chains.</p>
        <Link
          href={ii1WelcomeHref({ tab: "signin", next: "/explore?tab=line" })}
          className="ii1-profile__btn ii1-profile__btn--primary"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <Ii1LineSurface profileHandle={state.handle} viewerAvatarUrl={state.avatarUrl} />
  );
}

export function Ii1PhoneProfilePanel() {
  const [state, setState] = useState<
    | { status: "loading" }
    | { status: "anon" }
    | {
        status: "ready";
        profile: PublicProfile;
        moments: ProfileMoment[];
        publicProjects: import("@/lib/portfolio/build-public-feed").PublicProjectSummary[];
        pinnedProjectIds: string[];
        socialCounts: import("@/lib/social/relationship-types").SocialCounts;
        pulse: import("@/types/profile").PublicPulseSummary | null;
        pulsePublic: boolean;
      }
  >({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadExploreTabProfile(), loadExploreTabMoments()]).then(async ([profile, moments]) => {
      if (cancelled) return;
      const pub = profile.public;
      const handle = profile.handle;
      if (!profile.signedIn || !handle || !pub) {
        setState({ status: "anon" });
        return;
      }
      let pulse: import("@/types/profile").PublicPulseSummary | null = null;
      let pulsePublic = false;
      try {
        const res = await fetch(`/api/public/pulse/${encodeURIComponent(handle)}`, {
          credentials: "include",
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            pulse?: import("@/types/profile").PublicPulseSummary | null;
            enabled?: boolean;
          };
          pulse = data.pulse ?? null;
          pulsePublic = Boolean(data.enabled);
        }
      } catch {
        /* soft-fail */
      }
      if (cancelled) return;
      setState({
        status: "ready",
        profile: { ...pub, handle },
        moments,
        publicProjects: profile.projects,
        pinnedProjectIds: profile.pinnedProjectIds,
        socialCounts: profile.socialCounts,
        pulse,
        pulsePublic,
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === "loading") {
    return (
      <div className="ii1-phone-tab-panel__loading" aria-busy>
        Loading Profile…
      </div>
    );
  }

  if (state.status === "anon") {
    return (
      <div className="ii1-profile ii1-profile--setup">
        <h1 className="ii1-profile__setup-title">Your profile</h1>
        <p className="ii1-profile__setup-lede">
          Sign in to see your posts, pulse, and pins here, without leaving Explore.
        </p>
        <Link
          href={ii1WelcomeHref({ tab: "signin", next: "/explore?tab=mine" })}
          className="ii1-profile__btn ii1-profile__btn--primary"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <Ii1ProfileView
      profile={state.profile}
      moments={state.moments}
      publicProjects={state.publicProjects}
      pinnedProjectIds={state.pinnedProjectIds}
      socialCounts={state.socialCounts}
      pulse={state.pulse}
      pulsePublic={state.pulsePublic}
      isOwner
      layout="side"
      viewerSignedIn
      createHref="/explore/create"
    />
  );
}

/** IG/Snap + room: Create mounts over phone tabs without killing Profile keep-alive. */
export function Ii1PhoneCreateStackPanel() {
  const [viewerUserId, setViewerUserId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/me", { credentials: "include", cache: "no-store" });
        const data = (await res.json().catch(() => ({}))) as { id?: string };
        if (!cancelled) {
          setViewerUserId(typeof data.id === "string" ? data.id : null);
          setReady(true);
        }
      } catch {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) {
    return (
      <div className="ii1-phone-tab-panel__loading" aria-busy>
        Opening Create…
      </div>
    );
  }

  return (
    <Ii1CreatePost viewerUserId={viewerUserId} onClose={() => closePhoneStackRoom()} />
  );
}
