"use client";

import Link from "next/link";
import { TimeMachineMark } from "@/components/feed/TimeMachineMark";
import { VaultFaceMedia } from "@/components/projects/VaultFaceMedia";
import { ESI_II1_WEB_URL } from "@/lib/config/public-hosts";
import { markVaultOpenedFrom } from "@/lib/navigation/vault-return";
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import type { PublicProjectSummary } from "@/lib/portfolio/build-public-feed";
import type { PublicProfile } from "@/types/profile";
import "@/app/vaultverse-profile.css";

type Props = {
  profile: PublicProfile;
  publicProjects: PublicProjectSummary[];
  isOwner?: boolean;
  timeMachineMark?: boolean;
};

/**
 * Vaultverse profile (vault.tryesi.com /u/@handle).
 * Shares handle + avatar with II.I, but stays a vault experience.
 */
export function VaultverseProfileView({
  profile,
  publicProjects,
  isOwner = false,
  timeMachineMark = false,
}: Props) {
  const av = sanitizeAvatarUrl(profile.avatarUrl);
  const initial = (profile.displayName || profile.handle || "?").slice(0, 1).toUpperCase();
  const vaults = publicProjects.filter((p) => {
    const vis = String(p.visibility || "").toLowerCase();
    return vis === "public" || vis === "unlisted" || isOwner;
  });

  return (
    <section className="esi-vaultverse-profile" aria-label="Vaultverse profile">
      <header className="esi-vaultverse-profile__hero">
        <span className="esi-vaultverse-profile__av" aria-hidden>
          {av ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={av} alt="" />
          ) : (
            initial
          )}
        </span>
        <div className="esi-vaultverse-profile__id">
          <h1 className="esi-vaultverse-profile__name">
            <span>{profile.displayName || profile.handle}</span>
            {timeMachineMark ? <TimeMachineMark /> : null}
          </h1>
          <p className="esi-vaultverse-profile__handle">@{profile.handle}</p>
          {profile.tagline || profile.bio ? (
            <p className="esi-vaultverse-profile__bio">{profile.tagline || profile.bio}</p>
          ) : null}
          <ul className="esi-vaultverse-profile__stats" aria-label="Vault stats">
            <li>
              <strong>{vaults.length}</strong>
              <span>Vaults</span>
            </li>
          </ul>
        </div>
      </header>

      <div className="esi-vaultverse-profile__actions">
        <Link href="/projects?tab=verse" className="esi-vaultverse-profile__action">
          Verse
        </Link>
        <Link href="/projects?tab=vaultverse" className="esi-vaultverse-profile__action">
          Vous
        </Link>
        <a
          href={`${ESI_II1_WEB_URL}/u/${encodeURIComponent(profile.handle)}`}
          className="esi-vaultverse-profile__action esi-vaultverse-profile__action--quiet"
        >
          II.I profile
        </a>
      </div>

      {vaults.length > 0 ? (
        <ul className="esi-vaultverse-profile__grid" aria-label="Public vaults">
          {vaults.map((v) => {
            const href = publicVaultDetailsHref({
              handle: profile.handle,
              vaultId: v.id,
              slug: v.slug,
              visibility: v.visibility,
            });
            return (
              <li key={v.id}>
                <Link
                  href={href}
                  className="esi-vaultverse-profile__pill"
                  aria-label={v.title}
                  onClick={markVaultOpenedFrom}
                >
                  {v.cover_preview_url ? (
                    <VaultFaceMedia
                      src={v.cover_preview_url}
                      kind={v.cover_media_kind}
                      className="esi-vaultverse-profile__pill-media"
                    />
                  ) : (
                    <span className="esi-vaultverse-profile__pill-empty">Seal</span>
                  )}
                  <span className="esi-vaultverse-profile__pill-title">{v.title}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="esi-vaultverse-profile__empty">
          {isOwner ? "Create a vault to show it here." : "No public vaults yet."}
        </p>
      )}
    </section>
  );
}
