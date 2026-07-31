"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { PortfolioFeed } from "@/components/feed/PortfolioFeed";
import { PublicProfileHero } from "@/components/feed/PublicProfileHero";
import { PublicPulseStrip } from "@/components/feed/PublicPulseStrip";
import { buildPublicPortfolioFeed, type PublicProjectSummary } from "@/lib/portfolio/build-public-feed";
import { II1_BRAND } from "@/lib/morpho/post-formats";
import type { PrivateProfile, ProfileMoment, PublicProfile, PublicPulseSummary } from "@/types/profile";

type PortfolioExperienceProps = {
  profile: PublicProfile;
  privateProfile?: PrivateProfile;
  moments: ProfileMoment[];
  publicProjects?: PublicProjectSummary[];
  isOwner?: boolean;
  pulsePublic?: boolean;
  pulse?: PublicPulseSummary | null;
  vaultLinkOverride?: string;
  onDelete?: (id: string) => void;
  composer?: ReactNode;
  variant?: "public" | "dashboard";
};

export function PortfolioExperience({
  profile: initialProfile,
  privateProfile: initialPrivate,
  moments,
  publicProjects = [],
  isOwner = false,
  pulsePublic = false,
  pulse: initialPulse = null,
  vaultLinkOverride,
  onDelete,
  composer,
  variant = "public",
}: PortfolioExperienceProps) {
  const [profile, setProfile] = useState(initialProfile);
  const [privateProfile, setPrivateProfile] = useState(initialPrivate);
  const [pulse, setPulse] = useState(initialPulse);

  useEffect(() => {
    setProfile(initialProfile);
  }, [initialProfile]);

  useEffect(() => {
    setPrivateProfile(initialPrivate);
  }, [initialPrivate]);

  useEffect(() => {
    setPulse(initialPulse);
  }, [initialPulse]);

  const feedMoments = useMemo(
    () => buildPublicPortfolioFeed(moments, publicProjects),
    [moments, publicProjects],
  );

  const showPulse = Boolean(pulse) && (pulsePublic || isOwner);
  const showPulsePrompt = isOwner && !pulsePublic && Boolean(pulse);

  async function savePulse(patch: { pulsePublic?: boolean; pulseNote?: string }) {
    setPrivateProfile((prev) =>
      prev
        ? {
            ...prev,
            pulsePublic: patch.pulsePublic ?? prev.pulsePublic,
          }
        : prev,
    );
    if (patch.pulseNote != null) {
      setProfile((prev) => ({ ...prev, pulseNote: patch.pulseNote }));
    }
    try {
      await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pulsePublic: patch.pulsePublic,
          pulseNote: patch.pulseNote,
        }),
      });
      if (patch.pulsePublic && !pulse && profile.handle) {
        const res = await fetch(`/api/public/pulse/${encodeURIComponent(profile.handle)}`, {
          credentials: "include",
        });
        if (res.ok) {
          const json = (await res.json()) as { pulse?: PublicPulseSummary | null };
          if (json.pulse) setPulse(json.pulse);
        }
      }
    } catch {
      // keep optimistic state
    }
  }

  async function saveMediaPosition(momentId: string, position: string) {
    try {
      await fetch(`/api/moments/${momentId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mediaObjectPosition: position }),
      });
    } catch {
      // ignore
    }
  }

  const shellClass =
    variant === "public" ? "esi-public-profile" : "esi-public-profile esi-public-profile--dashboard";

  return (
    <div className={shellClass}>
      {variant === "public" ? <div className="esi-public-profile__ambient" aria-hidden /> : null}

      {variant === "public" ? (
        <header className="esi-public-profile__header">
          <EsiHomeLink className="esi-public-profile__brand">
            {II1_BRAND.mark}
          </EsiHomeLink>
          {isOwner ? (
            <Link href="/studio" className="esi-public-profile__owner-link">
              Time machine
            </Link>
          ) : (
            <Link href="/begin" className="esi-public-profile__owner-link">
              Begin with Esi
            </Link>
          )}
          <Link href="/explore" className="esi-public-profile__explore-link">
            Browse designers
          </Link>
        </header>
      ) : null}

      <main className="esi-public-profile__main">
        <PublicProfileHero
          profile={profile}
          isOwner={isOwner}
          onProfileChange={(next, publicUrl) => {
            setProfile(next);
            if (publicUrl && publicUrl !== `/u/${profile.handle}`) {
              window.history.replaceState(null, "", publicUrl);
            }
          }}
        />

        {showPulse && pulse ? (
          <PublicPulseStrip
            pulse={pulse}
            handle={profile.handle}
            pulseNote={profile.pulseNote}
            isOwner={isOwner}
            pulsePublic={privateProfile?.pulsePublic ?? pulsePublic}
            onSave={isOwner ? savePulse : undefined}
          />
        ) : showPulsePrompt && pulse ? (
          <div className="esi-public-pulse esi-public-pulse--off">
            <p className="esi-public-pulse__eyebrow">Pulse</p>
            <p className="esi-public-pulse__lede">
              Your activity heatmap is private. Turn it on to show visitors your design rhythm.
            </p>
            <button
              type="button"
              className="esi-public-profile__edit-btn"
              onClick={() => void savePulse({ pulsePublic: true })}
            >
              Make pulse public
            </button>
          </div>
        ) : null}

        <section aria-labelledby="portfolio-feed-heading">
          <h2 id="portfolio-feed-heading" className="esi-public-profile__feed-title">
            <span className="esi-public-profile__feed-ii1" title="From II.I">
              II.I
            </span>{" "}
            Feed
          </h2>
          {composer}
          <PortfolioFeed
            moments={feedMoments}
            emptyTitle="No public moments yet"
            emptyBody="Photos, clips, and process lanes appear here as you Timorph versions. Demo II.I cards show the layout until you publish."
            onDelete={onDelete}
            vaultLinkOverride={vaultLinkOverride}
            profileHandle={profile.handle}
            profileDisplayName={profile.displayName}
            profileAvatarUrl={profile.avatarUrl}
            isOwner={isOwner}
            onMediaPositionChange={isOwner ? saveMediaPosition : undefined}
            feedContext="profile"
          />
        </section>
      </main>
    </div>
  );
}
