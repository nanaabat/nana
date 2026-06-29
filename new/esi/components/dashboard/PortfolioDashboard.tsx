"use client";

import Link from "next/link";
import { useState } from "react";
import { MomentComposer } from "@/components/feed/MomentComposer";
import { MomentsFeed } from "@/components/feed/MomentsFeed";
import { EsiPulsePanel } from "@/components/feed/EsiPulsePanel";
import { useWorkspaceData } from "@/hooks/useWorkspaceData";
import { useEsiProfile } from "@/hooks/useEsiProfile";
import { DEFAULT_PUBLIC_PROFILE } from "@/lib/client/profile-store";

type FeedTab = "feed" | "pulse";

export function PortfolioDashboard() {
  const { projects, hasProjects, activityStats, activityTotal, activityDays } = useWorkspaceData();
  const { profile, publicUrl, publicMoments, postMoment, deleteMoment } = useEsiProfile(projects);
  const [feedTab, setFeedTab] = useState<FeedTab>("feed");

  const publicProfile = profile?.public ?? DEFAULT_PUBLIC_PROFILE;
  const initials = publicProfile.displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const publicVaultCount = projects.filter((p) => p.visibility === "public").length;

  return (
    <div className="esi-portfolio">
      <header className="esi-portfolio__masthead">
        <div className="esi-portfolio__intro">
          <div className="esi-feed__avatar esi-portfolio__avatar">
            {publicProfile.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={publicProfile.avatarUrl} alt="" className="esi-feed__avatar-img" />
            ) : (
              <span className="esi-feed__avatar-fallback">{initials}</span>
            )}
          </div>

          <div className="esi-portfolio__copy">
            <p className="esi-portfolio__eyebrow">Public portfolio</p>
            <h1 className="esi-portfolio__handle">
              {publicProfile.handle ? `@${publicProfile.handle}` : "Your portfolio"}
            </h1>
            {publicProfile.displayName ? (
              <p className="esi-portfolio__name">{publicProfile.displayName}</p>
            ) : null}
            <p className="esi-portfolio__lede">
              {publicProfile.tagline ||
                publicProfile.bio ||
                "Share moments from the work — vault updates, pulse, and real photos."}
            </p>
          </div>
        </div>

        <dl className="esi-portfolio__stats">
          <div>
            <dt>Moments</dt>
            <dd>{publicMoments.length}</dd>
          </div>
          <div>
            <dt>Public vaults</dt>
            <dd>{publicVaultCount}</dd>
          </div>
          <div>
            <dt>Streak</dt>
            <dd>{activityStats.currentStreakDays}d</dd>
          </div>
        </dl>

        <div className="esi-portfolio__actions">
          {publicUrl ? (
            <Link
              href={publicUrl}
              className="esi-portfolio__link"
              target="_blank"
              rel="noopener noreferrer"
            >
              Visitor view
            </Link>
          ) : null}
          <Link href="/settings" className="esi-portfolio__link esi-portfolio__link--primary">
            Edit profile
          </Link>
        </div>
      </header>

      <nav className="esi-portfolio__nav" role="tablist" aria-label="Portfolio views">
        {(
          [
            ["feed", "Feed"],
            ["pulse", "Pulse"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={feedTab === id}
            className={`esi-portfolio__nav-btn${feedTab === id ? " is-active" : ""}`}
            onClick={() => setFeedTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      <div className="esi-portfolio__panel">
        {feedTab === "feed" ? (
          <div className="esi-portfolio__feed">
            <MomentComposer
              visibility="public"
              projects={projects.map((p) => ({ id: p.id, title: p.title }))}
              onPost={postMoment}
            />
            <MomentsFeed
              moments={publicMoments}
              emptyTitle="Your portfolio feed is ready"
              emptyBody="Post a photo, clip, or vault update — what you share here is what visitors see on your public page."
              onDelete={deleteMoment}
            />
          </div>
        ) : (
          <div className="esi-portfolio__pulse">
            <EsiPulsePanel
              hasProjects={hasProjects}
              activityTotal={activityTotal}
              activityDays={activityDays}
              activityStats={activityStats}
            />
          </div>
        )}
      </div>
    </div>
  );
}
