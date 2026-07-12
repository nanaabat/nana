"use client";

import { Suspense } from "react";
import Link from "next/link";
import { EchoCard } from "@/components/dashboard/EchoCard";
import { AdminFinanceSummary } from "@/components/admin/AdminFinanceSummary";
import { MomentComposer } from "@/components/feed/MomentComposer";
import { PortfolioExperience } from "@/components/feed/PortfolioExperience";
import { useWorkspaceData } from "@/hooks/useWorkspaceData";
import { useEsiProfile } from "@/hooks/useEsiProfile";
import { DEFAULT_PUBLIC_PROFILE } from "@/lib/client/profile-store";
import type { PublicPulseSummary } from "@/types/profile";
import { useEffect, useState } from "react";

export function PortfolioDashboard({
  signedIn = false,
  showCompanyFinance = false,
  adminEmail,
}: {
  signedIn?: boolean;
  /** Server-gated: admin with company_finance only. Never true for regular users. */
  showCompanyFinance?: boolean;
  adminEmail?: string;
}) {
  const { projects, activityStats, activityTotal, activityDays } = useWorkspaceData();
  const { profile, privateProfile, publicUrl, apiMoments, postMoment, deleteMoment, meHandle } =
    useEsiProfile(projects);
  const [pulse, setPulse] = useState<PublicPulseSummary | null>(null);

  const publicProfile = profile?.public ?? DEFAULT_PUBLIC_PROFILE;
  const handle = publicProfile.handle || meHandle;

  useEffect(() => {
    if (!handle) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/public/pulse/${encodeURIComponent(handle)}`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as { enabled?: boolean; pulse?: PublicPulseSummary | null };
        if (!cancelled && json.pulse) setPulse(json.pulse);
      } catch {
        // owner preview falls back to workspace activity below
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [handle]);

  const pulseFromWorkspace: PublicPulseSummary = {
    activeDays: activityDays.filter((d) => d.count > 0).length,
    currentStreakDays: activityStats.currentStreakDays,
    longestStreakDays: activityStats.longestStreakDays,
    days: activityDays,
  };

  const publicProjects = projects
    .filter((p) => p.visibility === "public")
    .map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug ?? p.title,
      state_count: p.state_count,
      last_state_at: p.last_state_at ?? p.updated_at ?? p.created_at,
    }));

  return (
    <div className="esi-portfolio-dashboard">
      <div className="esi-portfolio-dashboard__bar">
        <p className="esi-portfolio-dashboard__eyebrow">Your public portfolio</p>
        <div className="esi-portfolio-dashboard__links">
          {publicUrl ? (
            <Link href={publicUrl} className="esi-portfolio__link" target="_blank" rel="noopener noreferrer">
              Visitor view
            </Link>
          ) : null}
          <Link href="/studio" className="esi-portfolio__link">
            Time machine
          </Link>
          <Link href="/account/profile" className="esi-portfolio__link esi-portfolio__link--primary">
            Settings
          </Link>
        </div>
      </div>

      {showCompanyFinance && adminEmail ? (
        <AdminFinanceSummary adminEmail={adminEmail} variant="dashboard" />
      ) : null}

      <Suspense fallback={<EchoCard signedIn={signedIn} />}>
        <EchoCard signedIn={signedIn} />
      </Suspense>

      <PortfolioExperience
        profile={publicProfile}
        privateProfile={privateProfile}
        moments={apiMoments.filter((m) => m.visibility === "public")}
        publicProjects={publicProjects}
        isOwner
        pulsePublic={privateProfile.pulsePublic}
        pulse={pulse ?? pulseFromWorkspace}
        onDelete={deleteMoment}
        variant="dashboard"
        composer={
          <MomentComposer
            visibility="public"
            projects={projects.map((p) => ({ id: p.id, title: p.title }))}
            onPost={postMoment}
          />
        }
      />
    </div>
  );
}
