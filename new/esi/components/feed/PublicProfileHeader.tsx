"use client";

import Link from "next/link";
import type { PublicProfile } from "@/types/profile";

type PublicProfileHeaderProps = {
  profile: PublicProfile;
  publicUrl?: string | null;
  stats: {
    vaults: number;
    publicMoments: number;
    streakDays: number;
    activeDays: number;
  };
};

export function PublicProfileHeader({ profile, publicUrl, stats }: PublicProfileHeaderProps) {
  const initials = profile.displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="esi-feed__profile">
      <div className="esi-feed__profile-main">
        <div className="esi-feed__avatar" aria-hidden>
          {profile.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.avatarUrl} alt="" className="esi-feed__avatar-img" />
          ) : (
            <span className="esi-feed__avatar-fallback">{initials}</span>
          )}
        </div>

        <div className="esi-feed__profile-copy">
          <div className="esi-feed__profile-topline">
            <h2 className="esi-feed__handle">
              {profile.handle ? `@${profile.handle}` : "…"}
            </h2>
            <div className="esi-feed__profile-links">
              {publicUrl ? (
                <Link href={publicUrl} className="esi-feed__view-public" target="_blank" rel="noopener noreferrer">
                  View public page
                </Link>
              ) : null}
              <Link href="/account/profile" className="esi-feed__edit-profile">
                Edit profile
              </Link>
            </div>
          </div>
          <p className="esi-feed__display-name">{profile.displayName}</p>
          <p className="esi-feed__tagline">{profile.tagline}</p>
          <p className="esi-feed__bio">{profile.bio}</p>
        </div>
      </div>

      <dl className="esi-feed__stats">
        <div>
          <dt>Vaults</dt>
          <dd>{stats.vaults}</dd>
        </div>
        <div>
          <dt>Moments</dt>
          <dd>{stats.publicMoments}</dd>
        </div>
        <div>
          <dt>Streak</dt>
          <dd>{stats.streakDays}d</dd>
        </div>
        <div>
          <dt>Pulse days</dt>
          <dd>{stats.activeDays}</dd>
        </div>
      </dl>
    </header>
  );
}
