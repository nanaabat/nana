"use client";

import { useState } from "react";
import Link from "next/link";
import { PublicProfileHeader } from "@/components/feed/PublicProfileHeader";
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

  return (
    <div className="esi-feed">
      <div className="esi-feed__mode-banner">
        <div>
          <p className="esi-feed__mode-label">Public profile</p>
          <p className="esi-feed__mode-copy">
            Portfolio feed — projects, pulse, and real moments you choose to share.
          </p>
        </div>
        <div className="esi-feed__mode-links">
          {publicUrl ? (
            <Link href={publicUrl} className="esi-feed__mode-link" target="_blank" rel="noopener noreferrer">
              Visitor view →
            </Link>
          ) : null}
          <Link href="/studio" className="esi-feed__mode-link">
            Private studio →
          </Link>
          <Link href="/settings#profile-dual-heading" className="esi-feed__mode-link">
            Both profiles →
          </Link>
        </div>
      </div>

      <PublicProfileHeader
        profile={publicProfile}
        publicUrl={publicUrl}
        stats={{
          vaults: projects.length,
          publicMoments: publicMoments.length,
          streakDays: activityStats.currentStreakDays,
          activeDays: activityTotal,
        }}
      />

      <div className="esi-feed__tabs" role="tablist" aria-label="Public profile views">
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
          Esi pulse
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
            emptyTitle="Your public feed is ready"
            emptyBody="Post a photo or clip of you in the work, link a vault, or make your first commit — moments appear here like a portfolio feed."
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
