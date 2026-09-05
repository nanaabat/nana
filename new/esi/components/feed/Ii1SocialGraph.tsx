"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type {
  FollowerUser,
  FollowingUser,
  SocialCounts,
  SocialStanceType,
} from "@/lib/social/relationship-types";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { mainProfileHref } from "@/lib/ii1/line-profile";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

type Panel = "following" | "followers" | "lovers" | "private" | null;

export type ProfileStatMetrics = {
  forks: number;
  posts: number;
  vaults: number;
  contributions: number;
  onPosts?: () => void;
  onVaults?: () => void;
  onContributions?: () => void;
};

type Props = {
  handle: string;
  counts: SocialCounts;
  isOwner?: boolean;
  /** Viewer's stance toward this profile (non-owner). Follow lives beside @handle. */
  viewerFollowing?: boolean;
  viewerStance?: SocialStanceType | null;
  canRelate?: boolean;
  onFollowingChange?: (following: boolean) => void;
  onCountsChange?: (counts: SocialCounts) => void;
  /** When set, render the II.I 3×3 profile stat matrix (followers → lovers). */
  metrics?: ProfileStatMetrics;
};

export function Ii1SocialGraph({
  handle,
  counts: initialCounts,
  isOwner = false,
  viewerStance = null,
  canRelate = false,
  onFollowingChange,
  onCountsChange,
  metrics,
}: Props) {
  const [counts, setCounts] = useState(initialCounts);
  const [stance, setStance] = useState<SocialStanceType | null>(viewerStance);
  const [panel, setPanel] = useState<Panel>(null);
  const [followingUsers, setFollowingUsers] = useState<FollowingUser[] | null>(null);
  const [followerUsers, setFollowerUsers] = useState<FollowerUser[] | null>(null);
  const [loverUsers, setLoverUsers] = useState<FollowerUser[] | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    setCounts(initialCounts);
    setFollowerUsers(null);
  }, [initialCounts]);

  useEffect(() => {
    setStance(viewerStance);
  }, [viewerStance]);

  async function openFollowing() {
    setPanel("following");
    setMsg(null);
    if (followingUsers) return;
    setLoadingList(true);
    try {
      const res = await fetch(`/api/social/${encodeURIComponent(handle)}/following`, {
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Could not load following");
      setFollowingUsers(Array.isArray(data.users) ? data.users : []);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not load following");
      setFollowingUsers([]);
    } finally {
      setLoadingList(false);
    }
  }

  async function openFollowers() {
    setPanel("followers");
    setMsg(null);
    if (followerUsers) return;
    setLoadingList(true);
    try {
      const res = await fetch(`/api/social/${encodeURIComponent(handle)}/followers`, {
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Could not load followers");
      setFollowerUsers(Array.isArray(data.users) ? data.users : []);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not load followers");
      setFollowerUsers([]);
    } finally {
      setLoadingList(false);
    }
  }

  function openPrivateCount(kind: "friends" | "haters" | "lovers") {
    if (kind === "lovers" && isOwner) {
      void openLovers();
      return;
    }
    setPanel("private");
    const label = `${kind[0]!.toUpperCase()}${kind.slice(1)}`;
    setMsg(`${label} is private.`);
  }

  async function openLovers() {
    setPanel("lovers");
    setMsg(null);
    if (loverUsers) return;
    setLoadingList(true);
    try {
      const res = await fetch(`/api/social/${encodeURIComponent(handle)}/lovers`, {
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Could not load lovers");
      setLoverUsers(Array.isArray(data.users) ? data.users : []);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not load lovers");
      setLoverUsers([]);
    } finally {
      setLoadingList(false);
    }
  }

  async function setEdge(edgeType: SocialStanceType, on: boolean) {
    if (!canRelate || isOwner) return;
    setBusy(edgeType);
    setMsg(null);
    try {
      const res = await fetch("/api/social/edge", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle, edgeType, on }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        window.location.href = ii1WelcomeHref({
          tab: "signin",
          next: mainProfileHref(handle),
        });
        return;
      }
      if (!res.ok) throw new Error(data?.message || "Could not update");
      const nextFollowing = Boolean(data.following);
      onFollowingChange?.(nextFollowing);
      setStance((data.stance as SocialStanceType | null) ?? null);
      setFollowerUsers(null);

      const countsRes = await fetch(`/api/social/${encodeURIComponent(handle)}/counts`, {
        credentials: "include",
      });
      const countsData = await countsRes.json().catch(() => ({}));
      if (countsRes.ok && countsData.counts) {
        const next = countsData.counts as SocialCounts;
        setCounts(next);
        onCountsChange?.(next);
      }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not update relationship");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="ii1-social">
      {metrics ? (
        <div className="ii1-profile__stat-grid" aria-label="Profile stats">
          <button
            type="button"
            className="ii1-social__stat ii1-social__stat--open"
            onClick={() => void openFollowers()}
          >
            <strong>{counts.followers ?? 0}</strong>
            <span>followers</span>
          </button>
          <button
            type="button"
            className="ii1-social__stat ii1-social__stat--open"
            onClick={() => void openFollowing()}
          >
            <strong>{counts.following}</strong>
            <span>following</span>
          </button>
          <span className="ii1-social__stat ii1-social__stat--static" title="Vaults others forked from you">
            <strong>{metrics.forks}</strong>
            <span>forks</span>
          </span>

          <button
            type="button"
            className={`ii1-social__stat${metrics.onPosts ? " ii1-social__stat--open" : ""}`}
            onClick={() => metrics.onPosts?.()}
          >
            <strong>{metrics.posts}</strong>
            <span>posts</span>
          </button>
          <button
            type="button"
            className={`ii1-social__stat${metrics.onVaults ? " ii1-social__stat--open" : ""}`}
            onClick={() => metrics.onVaults?.()}
          >
            <strong>{metrics.vaults}</strong>
            <span>vaults</span>
          </button>
          <button
            type="button"
            className={`ii1-social__stat${metrics.onContributions ? " ii1-social__stat--open" : ""}`}
            onClick={() => metrics.onContributions?.()}
          >
            <strong>{metrics.contributions}</strong>
            <span>contributions</span>
          </button>

          <button type="button" className="ii1-social__stat" onClick={() => openPrivateCount("friends")}>
            <strong>{counts.friends}</strong>
            <span>friends</span>
          </button>
          <button type="button" className="ii1-social__stat" onClick={() => openPrivateCount("haters")}>
            <strong>{counts.haters}</strong>
            <span>haters</span>
          </button>
          <button
            type="button"
            className={`ii1-social__stat${isOwner ? " ii1-social__stat--open" : ""}`}
            onClick={() => openPrivateCount("lovers")}
          >
            <strong>{counts.lovers}</strong>
            <span>lovers</span>
          </button>
        </div>
      ) : (
        <div className="ii1-profile__stats ii1-social__counts" aria-label="Social graph">
          <button type="button" className="ii1-social__stat ii1-social__stat--open" onClick={() => void openFollowers()}>
            <strong>{counts.followers ?? 0}</strong> followers
          </button>
          <button type="button" className="ii1-social__stat" onClick={() => openPrivateCount("friends")}>
            <strong>{counts.friends}</strong> friends
          </button>
          <button type="button" className="ii1-social__stat" onClick={() => openPrivateCount("haters")}>
            <strong>{counts.haters}</strong> haters
          </button>
          <button
            type="button"
            className={`ii1-social__stat${isOwner ? " ii1-social__stat--open" : ""}`}
            onClick={() => openPrivateCount("lovers")}
          >
            <strong>{counts.lovers}</strong> lovers
          </button>
          <button type="button" className="ii1-social__stat ii1-social__stat--open" onClick={() => void openFollowing()}>
            <strong>{counts.following}</strong> following
          </button>
        </div>
      )}

      {!isOwner && canRelate ? (
        <>
          <div className="ii1-social__actions" aria-label="Your stance">
            <button
              type="button"
              className={`ii1-profile__btn${stance === "friend" ? " is-on" : ""}`}
              disabled={busy != null}
              onClick={() => void setEdge("friend", stance !== "friend")}
            >
              Friend
            </button>
            <button
              type="button"
              className={`ii1-profile__btn${stance === "lover" ? " is-on" : ""}`}
              disabled={busy != null}
              onClick={() => void setEdge("lover", stance !== "lover")}
            >
              Lover
            </button>
            <button
              type="button"
              className={`ii1-profile__btn${stance === "hater" ? " is-on" : ""}`}
              disabled={busy != null}
              onClick={() => void setEdge("hater", stance !== "hater")}
            >
              Hater
            </button>
          </div>
        </>
      ) : null}

      {panel === "followers" ? (
        <div className="ii1-social__panel" role="dialog" aria-label="Followers">
          <header className="ii1-social__panel-head">
            <h3 className="ii1-social__panel-title">Followers</h3>
            <button type="button" className="ii1-social__close" onClick={() => setPanel(null)}>
              Close
            </button>
          </header>
          <p className="ii1-social__hint">
            People who follow or marked this profile. Roles stay private.
          </p>
          {loadingList ? (
            <p className="ii1-social__hint">Loading…</p>
          ) : followerUsers && followerUsers.length > 0 ? (
            <ul className="ii1-social__list">
              {followerUsers.map((u) => (
                <li key={u.handle}>
                  <Link href={mainProfileHref(u.handle)} className="ii1-social__user">
                    <span className="ii1-social__user-avatar" aria-hidden>
                      {sanitizeAvatarUrl(u.avatarUrl) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={sanitizeAvatarUrl(u.avatarUrl) as string}
                          alt=""
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <span>{(u.displayName || u.handle).slice(0, 1).toUpperCase()}</span>
                      )}
                    </span>
                    <span className="ii1-social__user-copy">
                      @{u.handle}
                      <span className="ii1-social__user-name">{u.displayName}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ii1-social__hint">No followers yet.</p>
          )}
        </div>
      ) : null}

      {panel === "lovers" && isOwner ? (
        <div className="ii1-social__panel" role="dialog" aria-label="Lovers">
          <header className="ii1-social__panel-head">
            <h3 className="ii1-social__panel-title">Lovers</h3>
            <button type="button" className="ii1-social__close" onClick={() => setPanel(null)}>
              Close
            </button>
          </header>
          <p className="ii1-social__hint">Only you can see this list.</p>
          {loadingList ? (
            <p className="ii1-social__hint">Loading…</p>
          ) : loverUsers && loverUsers.length > 0 ? (
            <ul className="ii1-social__list">
              {loverUsers.map((u) => (
                <li key={u.handle}>
                  <Link href={mainProfileHref(u.handle)} className="ii1-social__user">
                    <span className="ii1-social__user-avatar" aria-hidden>
                      {sanitizeAvatarUrl(u.avatarUrl) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={sanitizeAvatarUrl(u.avatarUrl) as string}
                          alt=""
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <span>{(u.displayName || u.handle).slice(0, 1).toUpperCase()}</span>
                      )}
                    </span>
                    <span className="ii1-social__user-copy">
                      @{u.handle}
                      <span className="ii1-social__user-name">{u.displayName}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ii1-social__hint">No lovers yet.</p>
          )}
        </div>
      ) : null}

      {panel === "following" ? (
        <div className="ii1-social__panel" role="dialog" aria-label="Following">
          <header className="ii1-social__panel-head">
            <h3 className="ii1-social__panel-title">Following</h3>
            <button type="button" className="ii1-social__close" onClick={() => setPanel(null)}>
              Close
            </button>
          </header>
          {loadingList ? (
            <p className="ii1-social__hint">Loading…</p>
          ) : followingUsers && followingUsers.length > 0 ? (
            <ul className="ii1-social__list">
              {followingUsers.map((u) => (
                <li key={u.handle}>
                  <Link href={mainProfileHref(u.handle)} className="ii1-social__user">
                    <span className="ii1-social__user-avatar" aria-hidden>
                      {sanitizeAvatarUrl(u.avatarUrl) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={sanitizeAvatarUrl(u.avatarUrl) as string}
                          alt=""
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <span>{(u.displayName || u.handle).slice(0, 1).toUpperCase()}</span>
                      )}
                    </span>
                    <span className="ii1-social__user-copy">
                      @{u.handle}
                      <span className="ii1-social__user-name">{u.displayName}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ii1-social__hint">
              Not Following anyone yet. Find people on For You, then lean in here.
            </p>
          )}
        </div>
      ) : null}

      {panel === "private" && msg ? (
        <p className="ii1-social__privacy" role="status">
          {msg}
        </p>
      ) : null}

      {msg && panel !== "private" ? <p className="ii1-profile__status">{msg}</p> : null}
    </div>
  );
}
