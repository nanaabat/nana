"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadProfileState } from "@/lib/client/profile-store";
import { isPlaceholderProfileHandle } from "@/lib/utils/slug";
import type { NavUserPayload } from "@/lib/auth/nav-user";
import type { PrivateProfile, PublicProfile } from "@/types/profile";

type ProfilePayload = {
  public: PublicProfile;
  private: PrivateProfile;
  publicUrl?: string;
};

export function ProfileDualPreview() {
  const [data, setData] = useState<ProfilePayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [profileRes, meRes] = await Promise.all([
          fetch("/api/profile", { credentials: "include", cache: "no-store" }),
          fetch("/api/me", { credentials: "include", cache: "no-store" }),
        ]);

        let ownerHandle = "";
        if (meRes.ok) {
          const me = (await meRes.json()) as NavUserPayload;
          ownerHandle = me.ownerHandle?.trim() ?? "";
        }

        if (profileRes.ok) {
          const json = (await profileRes.json()) as ProfilePayload;
          const handle = isPlaceholderProfileHandle(json.public.handle)
            ? ownerHandle
            : json.public.handle;
          setData({
            ...json,
            public: { ...json.public, handle },
            publicUrl: json.publicUrl ?? `/u/${handle}`,
          });
        } else {
          const local = loadProfileState(ownerHandle);
          setData({
            public: local.public,
            private: local.private,
            publicUrl: local.public.handle ? `/u/${local.public.handle}` : undefined,
          });
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return null;
  if (!data) return null;

  const { public: pub, private: priv } = data;
  const publicUrl = data.publicUrl ?? `/u/${pub.handle}`;
  const atUrl = publicUrl.replace("/u/", "/@");
  const initials = pub.displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <section className="esi-profile-dual" aria-labelledby="profile-dual-heading">
      <div className="esi-profile-dual__head">
        <div>
          <h3 id="profile-dual-heading" className="esi-profile-dual__title">
            Your two profiles
          </h3>
          <p className="esi-profile-dual__sub">
            Public is what visitors see on your portfolio page. Private is your studio: vaults, notes, and
            behind-the-scenes moments.
          </p>
        </div>
      </div>

      <div className="esi-profile-dual__grid">
        <article className="esi-profile-dual__card esi-profile-dual__card--public">
          <header className="esi-profile-dual__card-head">
            <span className="esi-profile-dual__badge">Public</span>
            <div className="esi-profile-dual__card-links">
              <Link href="/dashboard">Open feed</Link>
              <Link href={publicUrl} target="_blank" rel="noopener noreferrer">
                Visitor page
              </Link>
              <Link href={atUrl} target="_blank" rel="noopener noreferrer">
                @{pub.handle}
              </Link>
            </div>
          </header>

          <div className="esi-profile-dual__preview">
            <div className="esi-feed__avatar esi-profile-dual__avatar">
              {pub.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={pub.avatarUrl} alt="" className="esi-feed__avatar-img" />
              ) : (
                <span className="esi-feed__avatar-fallback">{initials}</span>
              )}
            </div>
            <div>
              <p className="esi-profile-dual__handle">@{pub.handle}</p>
              <p className="esi-profile-dual__name">{pub.displayName}</p>
              <p className="esi-profile-dual__line">{pub.tagline}</p>
              <p className="esi-profile-dual__bio">{pub.bio}</p>
            </div>
          </div>
        </article>

        <article className="esi-profile-dual__card esi-profile-dual__card--private">
          <header className="esi-profile-dual__card-head">
            <span className="esi-profile-dual__badge esi-profile-dual__badge--private">Private</span>
            <div className="esi-profile-dual__card-links">
              <Link href="/studio">Open studio</Link>
              <Link href="/account/profile">Edit note</Link>
            </div>
          </header>

          <div className="esi-profile-dual__preview">
            <div className="esi-profile-dual__lock" aria-hidden>
              ◆
            </div>
            <div>
              <p className="esi-profile-dual__name">{pub.displayName}&apos;s studio</p>
              <p className="esi-profile-dual__line">{priv.studioNote}</p>
              <p className="esi-profile-dual__meta">
                New vaults default to{" "}
                <span>{priv.defaultVaultVisibility}</span>
              </p>
              <p className="esi-profile-dual__hint">
                Private moments, WIP shots, and vault machinery never appear on the public page unless you post
                them to the feed.
              </p>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
