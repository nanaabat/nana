"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExploreTimeMachineFeed } from "@/components/explore/ExploreTimeMachineFeed";
import { Ii1ExploreSearch } from "@/components/explore/Ii1ExploreSearch";
import { Ii1ChronicleReels } from "@/components/feed/Ii1ChronicleReels";
import { Ii1LineSurface } from "@/components/feed/Ii1LineSurface";
import { Ii1ProfileView } from "@/components/feed/Ii1ProfileView";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { exploreItemsToChronicleMoments } from "@/lib/morpho/chronicle-reels";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import type { ProfileMoment, PublicProfile } from "@/types/profile";

/**
 * Client panels for phone tabs that were not the landing RSC route.
 * Same idea as Line dock: mount on first visit, keep mounted, flip visibility.
 */

export function Ii1PhoneSearchPanel() {
  return <Ii1ExploreSearch />;
}

export function Ii1PhoneHomePanel() {
  const [items, setItems] = useState<ExploreFeedItem[] | null>(null);
  const [viewerHandle, setViewerHandle] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [feedRes, profileRes] = await Promise.all([
          fetch("/api/explore/feed?limit=48", { credentials: "include" }),
          fetch("/api/profile", { credentials: "include" }),
        ]);
        if (cancelled) return;
        if (feedRes.ok) {
          const data = (await feedRes.json()) as { items?: ExploreFeedItem[] };
          setItems(data.items ?? []);
        } else {
          setItems([]);
        }
        if (profileRes.ok) {
          const data = (await profileRes.json()) as {
            public?: { handle?: string };
          };
          setSignedIn(true);
          setViewerHandle(data.public?.handle ?? null);
        }
      } catch {
        if (!cancelled) setItems([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!items) {
    return (
      <div className="ii1-phone-tab-panel__loading" aria-busy>
        Loading Ladder…
      </div>
    );
  }

  return (
    <ExploreTimeMachineFeed
      items={items}
      viewerHandle={viewerHandle}
      viewerSignedIn={signedIn}
      feedScope="all"
    />
  );
}

export function Ii1PhoneChroniclePanel() {
  const [posts, setPosts] = useState<ReturnType<typeof momentsToIi1Posts> | null>(null);
  const [viewerHandle, setViewerHandle] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [feedRes, profileRes] = await Promise.all([
          fetch("/api/explore/feed?limit=48", { credentials: "include" }),
          fetch("/api/profile", { credentials: "include" }),
        ]);
        if (cancelled) return;
        const feed = feedRes.ok
          ? ((await feedRes.json()) as { items?: ExploreFeedItem[] })
          : { items: [] };
        const moments = exploreItemsToChronicleMoments(feed.items ?? [], 48);
        setPosts(momentsToIi1Posts(moments));
        if (profileRes.ok) {
          const data = (await profileRes.json()) as {
            public?: { handle?: string };
          };
          setSignedIn(true);
          setViewerHandle(data.public?.handle ?? null);
        }
      } catch {
        if (!cancelled) setPosts([]);
      }
    })();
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
    (async () => {
      try {
        const res = await fetch("/api/profile", { credentials: "include" });
        if (cancelled) return;
        if (!res.ok) {
          setState({ status: "anon" });
          return;
        }
        const data = (await res.json()) as {
          public?: { handle?: string; avatarUrl?: string };
        };
        const handle = data.public?.handle?.trim();
        if (!handle) {
          setState({ status: "anon" });
          return;
        }
        setState({
          status: "ready",
          handle,
          avatarUrl: sanitizeAvatarUrl(data.public?.avatarUrl) ?? null,
        });
      } catch {
        if (!cancelled) setState({ status: "anon" });
      }
    })();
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
      }
  >({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const profileRes = await fetch("/api/profile", { credentials: "include" });
        if (cancelled) return;
        if (!profileRes.ok) {
          setState({ status: "anon" });
          return;
        }
        const profileJson = (await profileRes.json()) as {
          public?: PublicProfile;
        };
        const pub = profileJson.public;
        const handle = pub?.handle?.trim();
        if (!handle || !pub) {
          setState({ status: "anon" });
          return;
        }
        let moments: ProfileMoment[] = [];
        try {
          const momentsRes = await fetch("/api/moments", { credentials: "include" });
          if (momentsRes.ok) {
            const data = (await momentsRes.json()) as { moments?: ProfileMoment[] };
            moments = data.moments ?? [];
          }
        } catch {
          /* empty moments ok */
        }
        if (cancelled) return;
        setState({
          status: "ready",
          profile: {
            ...pub,
            handle,
            avatarUrl: sanitizeAvatarUrl(pub.avatarUrl) ?? pub.avatarUrl,
          },
          moments,
        });
      } catch {
        if (!cancelled) setState({ status: "anon" });
      }
    })();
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
          href={ii1WelcomeHref({ tab: "signin", next: "/explore?tab=profile" })}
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
      isOwner
      layout="side"
      viewerSignedIn
      createHref="/explore/create"
    />
  );
}
