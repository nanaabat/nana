"use client";

import Link from "next/link";
import type { PrivateProfile, PublicProfile } from "@/types/profile";

const VISIBILITY_LABELS: Record<PrivateProfile["defaultVaultVisibility"], string> = {
  private: "Private",
  unlisted: "Unlisted",
  public: "Public",
};

type PrivateProfileHeaderProps = {
  publicProfile: PublicProfile;
  privateProfile: PrivateProfile;
  publicUrl?: string | null;
  stats: {
    vaults: number;
    privateMoments: number;
    privateVaults: number;
  };
};

export function PrivateProfileHeader({
  publicProfile,
  privateProfile,
  publicUrl,
  stats,
}: PrivateProfileHeaderProps) {
  const initials = publicProfile.displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="esi-studio__profile">
      <div className="esi-studio__profile-main">
        <div className="esi-feed__avatar esi-studio__profile-avatar" aria-hidden>
          {publicProfile.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={publicProfile.avatarUrl} alt="" className="esi-feed__avatar-img" />
          ) : (
            <span className="esi-feed__avatar-fallback">{initials}</span>
          )}
        </div>

        <div className="esi-studio__profile-copy">
          <div className="esi-studio__profile-topline">
            <p className="esi-studio__profile-label">Private studio</p>
            <div className="esi-feed__profile-links">
              {publicUrl ? (
                <Link href={publicUrl} className="esi-feed__view-public" target="_blank" rel="noopener noreferrer">
                  View public page
                </Link>
              ) : null}
              <Link href="/account/profile" className="esi-feed__edit-profile">
                Edit profiles
              </Link>
            </div>
          </div>
          <h2 className="esi-studio__profile-name">{publicProfile.displayName}</h2>
          <p className="esi-studio__profile-note">{privateProfile.studioNote}</p>
          <p className="esi-studio__profile-meta">
            Default new vaults:{" "}
            <span>{VISIBILITY_LABELS[privateProfile.defaultVaultVisibility]}</span>
          </p>
        </div>
      </div>

      <dl className="esi-feed__stats esi-studio__profile-stats">
        <div>
          <dt>Vaults</dt>
          <dd>{stats.vaults}</dd>
        </div>
        <div>
          <dt>Private</dt>
          <dd>{stats.privateVaults}</dd>
        </div>
        <div>
          <dt>Moments</dt>
          <dd>{stats.privateMoments}</dd>
        </div>
        <div>
          <dt>Visibility</dt>
          <dd>{VISIBILITY_LABELS[privateProfile.defaultVaultVisibility]}</dd>
        </div>
      </dl>
    </header>
  );
}
