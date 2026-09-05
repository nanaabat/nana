"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { mainProfileHref } from "@/lib/ii1/line-profile";
import type { SocialCounts } from "@/lib/social/relationship-types";

type Props = {
  handle: string;
  initialFollowing?: boolean;
  /** Compact control beside @handle in feed / profile hero. */
  variant?: "inline" | "profile";
  demo?: boolean;
  /** Signed-out viewers still see Follow; click routes here. */
  loginNext?: string;
  signedIn?: boolean;
  onFollowingChange?: (following: boolean) => void;
  /** Called after a successful toggle so counts can refresh. */
  onCountsChange?: (counts: SocialCounts) => void;
};

/**
 * Primary Follow control beside a username.
 * Uses POST /api/social/edge { edgeType: "following" }.
 */
export function FollowHandleButton({
  handle,
  initialFollowing = false,
  variant = "inline",
  demo = false,
  loginNext,
  signedIn = true,
  onFollowingChange,
  onCountsChange,
}: Props) {
  const [following, setFollowing] = useState(initialFollowing);
  const [busy, setBusy] = useState(false);
  const next = loginNext ?? mainProfileHref(handle);

  useEffect(() => {
    setFollowing(initialFollowing);
  }, [initialFollowing, handle]);

  if (!handle) return null;

  if (!signedIn && !demo) {
    return (
      <Link
        href={ii1WelcomeHref({ tab: "signin", next })}
        className={
          variant === "profile"
            ? "ii1-profile__btn ii1-profile__btn--primary ii1-follow-btn"
            : "ii1-follow-btn ii1-follow-btn--inline"
        }
      >
        Follow
      </Link>
    );
  }

  async function toggle() {
    if (demo) {
      const nextOn = !following;
      setFollowing(nextOn);
      onFollowingChange?.(nextOn);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/social/edge", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle, edgeType: "following", on: !following }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        following?: boolean;
        message?: string;
      };
      if (res.status === 401) {
        window.location.href = ii1WelcomeHref({ tab: "signin", next });
        return;
      }
      if (!res.ok) throw new Error(data.message || "Could not update follow");
      const nextOn = Boolean(data.following);
      setFollowing(nextOn);
      onFollowingChange?.(nextOn);

      if (onCountsChange) {
        const countsRes = await fetch(`/api/social/${encodeURIComponent(handle)}/counts`, {
          credentials: "include",
        });
        const countsData = await countsRes.json().catch(() => ({}));
        if (countsRes.ok && countsData.counts) {
          onCountsChange(countsData.counts as SocialCounts);
        }
      }
    } catch {
      /* keep prior state */
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      className={
        variant === "profile"
          ? `ii1-profile__btn ii1-profile__btn--primary ii1-follow-btn${following ? " is-on" : ""}`
          : `ii1-follow-btn ii1-follow-btn--inline${following ? " is-on" : ""}`
      }
      disabled={busy}
      aria-pressed={following}
      onClick={(e) => {
        e.stopPropagation();
        void toggle();
      }}
    >
      {following ? "Following" : "Follow"}
    </button>
  );
}
