"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type {
  FollowerUser,
  FollowingUser,
  SocialCounts,
  SocialStanceType,
} from "@/lib/social/relationship-types";

type Panel = "following" | "followers" | "private" | null;

type Props = {
  handle: string;
  counts: SocialCounts;
  isOwner?: boolean;
  /** Viewer's current edges toward this profile (non-owner). */
  viewerFollowing?: boolean;
  viewerStance?: SocialStanceType | null;
  canRelate?: boolean;
};

export function Ii1SocialGraph({
  handle,
  counts: initialCounts,
  isOwner = false,
  viewerFollowing = false,
  viewerStance = null,
  canRelate = false,
}: Props) {
  const [counts, setCounts] = useState(initialCounts);
  const [following, setFollowing] = useState(viewerFollowing);
  const [stance, setStance] = useState<SocialStanceType | null>(viewerStance);
  const [panel, setPanel] = useState<Panel>(null);
  const [followingUsers, setFollowingUsers] = useState<FollowingUser[] | null>(null);
  const [followerUsers, setFollowerUsers] = useState<FollowerUser[] | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    setCounts(initialCounts);
  }, [initialCounts]);

  useEffect(() => {
    setFollowing(viewerFollowing);
    setStance(viewerStance);
  }, [viewerFollowing, viewerStance]);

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
    setPanel("private");
    setMsg(
      `${kind[0]!.toUpperCase()}${kind.slice(1)} are private — only the count is visible.`,
    );
  }

  async function setEdge(edgeType: "following" | SocialStanceType, on: boolean) {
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
        window.location.href = `/login?next=/u/${encodeURIComponent(handle)}`;
        return;
      }
      if (!res.ok) throw new Error(data?.message || "Could not update");
      setFollowing(Boolean(data.following));
      setStance((data.stance as SocialStanceType | null) ?? null);
      setFollowerUsers(null);

      const countsRes = await fetch(`/api/social/${encodeURIComponent(handle)}/counts`, {
        credentials: "include",
      });
      const countsData = await countsRes.json().catch(() => ({}));
      if (countsRes.ok && countsData.counts) {
        setCounts(countsData.counts as SocialCounts);
      }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not update relationship");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="ii1-social">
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
        <button type="button" className="ii1-social__stat" onClick={() => openPrivateCount("lovers")}>
          <strong>{counts.lovers}</strong> lovers
        </button>
        <button type="button" className="ii1-social__stat ii1-social__stat--open" onClick={() => void openFollowing()}>
          <strong>{counts.following}</strong> following
        </button>
      </div>

      {!isOwner && canRelate ? (
        <div className="ii1-social__actions" aria-label="Your relationship">
          <button
            type="button"
            className={`ii1-profile__btn${following ? " is-on" : ""}`}
            disabled={busy != null}
            onClick={() => void setEdge("following", !following)}
          >
            {following ? "Following" : "Follow"}
          </button>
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
      ) : null}

      {panel === "followers" ? (
        <div className="ii1-social__panel" role="dialog" aria-label="Followers">
          <header className="ii1-social__panel-head">
            <h3 className="ii1-social__panel-title">Followers</h3>
            <button type="button" className="ii1-social__close" onClick={() => setPanel(null)}>
              Close
            </button>
          </header>
          <p className="ii1-social__hint">People who marked this profile — roles stay private.</p>
          {loadingList ? (
            <p className="ii1-social__hint">Loading…</p>
          ) : followerUsers && followerUsers.length > 0 ? (
            <ul className="ii1-social__list">
              {followerUsers.map((u) => (
                <li key={u.handle}>
                  <Link href={`/u/${u.handle}`} className="ii1-social__user">
                    @{u.handle}
                    <span className="ii1-social__user-name">{u.displayName}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ii1-social__hint">No followers yet.</p>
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
                  <Link href={`/u/${u.handle}`} className="ii1-social__user">
                    @{u.handle}
                    <span className="ii1-social__user-name">{u.displayName}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ii1-social__hint">Not following anyone yet.</p>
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
