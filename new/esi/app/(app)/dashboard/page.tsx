"use client";

import Link from "next/link";
import { useState } from "react";
import { MomentComposer } from "@/components/feed/MomentComposer";
import { MomentsFeed } from "@/components/feed/MomentsFeed";
import { EsiPulsePanel } from "@/components/feed/EsiPulsePanel";
import { useWorkspaceData } from "@/hooks/useWorkspaceData";
import { useEsiProfile } from "@/hooks/useEsiProfile";
import { DEFAULT_PUBLIC_PROFILE } from "@/lib/client/profile-store";

export default function DashboardPage() {
  const { projects, hasProjects, activityStats, activityTotal, activityDays } = useWorkspaceData();
  const { profile, publicUrl, publicMoments, postMoment, deleteMoment } = useEsiProfile(projects);
  const [feedTab, setFeedTab] = useState<"feed" | "pulse">("feed");

  const publicProfile = profile?.public ?? DEFAULT_PUBLIC_PROFILE;
  const initials = publicProfile.displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="esi-portfolio-page">
      <section className="esi-workspace-hero esi-workspace-hero--portfolio" aria-labelledby="portfolio-hero-heading">
        <div className="esi-workspace-hero__inner">
          <div className="esi-portfolio-hero__profile">
            <div className="esi-feed__avatar esi-portfolio-hero__avatar">
              {publicProfile.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={publicProfile.avatarUrl} alt="" className="esi-feed__avatar-img" />
              ) : (
                <span className="esi-feed__avatar-fallback">{initials}</span>
              )}
            </div>
            <div>
              <p className="esi-studio__eyebrow">Public portfolio</p>
              <h2 id="portfolio-hero-heading" className="esi-workspace-hero__display">
                {publicProfile.handle ? `@${publicProfile.handle}` : "…"}
              </h2>
              <p className="esi-workspace-hero__lede">
                {publicProfile.tagline || publicProfile.bio || "Share moments from the work — vault updates, pulse, and real photos."}
              </p>
              <div className="esi-workspace-hero__chips">
                <span className="esi-workspace-hero__chip">
                  <strong>{publicMoments.length}</strong> moments
                </span>
                <span className="esi-workspace-hero__chip">
                  <strong>{projects.filter((p) => p.visibility === "public").length}</strong> public vaults
                </span>
                <span className="esi-workspace-hero__chip">
                  <strong>{activityStats.currentStreakDays}d</strong> streak
                </span>
              </div>
            </div>
          </div>
          <div className="esi-workspace-hero__actions">
            {publicUrl ? (
              <Link
                href={publicUrl}
                className="esi-workspace__cta"
                target="_blank"
                rel="noopener noreferrer"
              >
                Visitor view
              </Link>
            ) : null}
            <Link href="/settings" className="esi-workspace__cta esi-workspace__cta--primary">
              Edit profile
            </Link>
          </div>
        </div>
      </section>

      <div className="esi-feed__tabs esi-portfolio-page__tabs" role="tablist" aria-label="Portfolio views">
        <button
          type="button"
          role="tab"
          aria-selected={feedTab === "feed"}
          className={`esi-feed__tab${feedTab === "feed" ? " is-active" : ""}`}
          onClick={() => setFeedTab("feed")}
        >
          Feed
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={feedTab === "pulse"}
          className={`esi-feed__tab${feedTab === "pulse" ? " is-active" : ""}`}
          onClick={() => setFeedTab("pulse")}
        >
          Pulse
        </button>
      </div>

      {feedTab === "feed" ? (
        <>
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
        </>
      ) : (
        <EsiPulsePanel
          hasProjects={hasProjects}
          activityTotal={activityTotal}
          activityDays={activityDays}
          activityStats={activityStats}
        />
      )}
    </div>
  );
}
