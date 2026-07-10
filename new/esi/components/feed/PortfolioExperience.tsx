"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChronicleRail } from "@/components/feed/ChronicleRail";
import { MorphlineTimeline } from "@/components/feed/MorphlineTimeline";
import { MorphreelStrip } from "@/components/feed/MorphreelStrip";
import { PortfolioFeed } from "@/components/feed/PortfolioFeed";
import { PublicProfileHero } from "@/components/feed/PublicProfileHero";
import { PublicPulseStrip } from "@/components/feed/PublicPulseStrip";
import { MORPHO_ACTIVITY_BY_ID, MORPHO_BRAND } from "@/lib/copy/morpho";
import { buildPublicPortfolioFeed, type PublicProjectSummary } from "@/lib/portfolio/build-public-feed";
import {
  CHRONICLE_PHASES,
  chroniclePhaseForMoment,
  filterMomentsByPhase,
  type ChroniclePhase,
} from "@/lib/portfolio/chronicle-phases";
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
  const [activePhase, setActivePhase] = useState<ChroniclePhase | "ALL">("ALL");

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

  const phaseCounts = useMemo(() => {
    const counts: Partial<Record<ChroniclePhase, number>> = {};
    for (const m of feedMoments) {
      const phase = chroniclePhaseForMoment(m);
      counts[phase] = (counts[phase] ?? 0) + 1;
    }
    return counts;
  }, [feedMoments]);

  const filteredMoments = useMemo(
    () => filterMomentsByPhase(feedMoments, activePhase),
    [feedMoments, activePhase],
  );

  const showPulse = Boolean(pulse) && (pulsePublic || isOwner);
  const showPulsePrompt = isOwner && !pulsePublic && Boolean(pulse);
  const morphline = MORPHO_ACTIVITY_BY_ID.morphline;
  const isPublic = variant === "public";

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

  const shellClass = isPublic
    ? "esi-public-profile"
    : "esi-public-profile esi-public-profile--dashboard";

  return (
    <div className={shellClass}>
      {isPublic ? <div className="esi-public-profile__ambient" aria-hidden /> : null}

      {isPublic ? (
        <header className="esi-public-profile__header">
          <Link href="/" className="esi-public-profile__brand" aria-label={`${MORPHO_BRAND.app} home`}>
            {MORPHO_BRAND.app}
          </Link>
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
            Explore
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

        {isPublic ? (
          <MorphreelStrip
            moments={feedMoments}
            profileHandle={profile.handle}
            profileDisplayName={profile.displayName}
            profileAvatarUrl={profile.avatarUrl}
          />
        ) : null}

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
              Your activity heatmap is private. Turn it on to show how your days move.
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

        {/* Phase rail (Sketch/Build/…) stays on dashboard / studio — not Morpho public */}
        {!isPublic ? (
          <ChronicleRail
            activePhase={activePhase}
            onPhaseChange={setActivePhase}
            momentCounts={phaseCounts}
          />
        ) : null}

        <section aria-labelledby="portfolio-feed-heading">
          <h2 id="portfolio-feed-heading" className="esi-public-profile__feed-title">
            {morphline.name}
          </h2>
          <p className="morphline__intro">
            Linked lists of process — images, sketches, drawings, video. Same process stays one
            chain; a different process is a different chain. Open a line to see process beside
            behind-the-scenes.
          </p>
          {composer}
          {isPublic ? (
            <MorphlineTimeline
              moments={feedMoments}
              emptyTitle="Nothing on the line yet"
              emptyBody="Share images, sketches, drawings, or video on a process — they link into a chain. A different process stays a different chain."
              vaultLinkOverride={vaultLinkOverride}
              isOwner={isOwner}
              onDelete={onDelete}
              onMediaPositionChange={isOwner ? saveMediaPosition : undefined}
            />
          ) : (
            <PortfolioFeed
              moments={filteredMoments}
              emptyTitle={
                activePhase === "ALL"
                  ? "No public moments yet"
                  : `No ${activePhase.toLowerCase()} moments yet`
              }
              emptyBody={
                activePhase === "ALL"
                  ? "Moments appear here as you share them."
                  : `Try another phase: ${CHRONICLE_PHASES.join(", ")}.`
              }
              onDelete={onDelete}
              vaultLinkOverride={vaultLinkOverride}
              profileHandle={profile.handle}
              profileDisplayName={profile.displayName}
              profileAvatarUrl={profile.avatarUrl}
              isOwner={isOwner}
              onMediaPositionChange={isOwner ? saveMediaPosition : undefined}
              feedContext="profile"
            />
          )}
        </section>
      </main>
    </div>
  );
}
