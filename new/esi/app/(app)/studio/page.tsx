"use client";

import Link from "next/link";
import { StudioWorkspace } from "@/components/studio/StudioWorkspace";
import { useWorkspaceData } from "@/hooks/useWorkspaceData";
import { useEsiProfile } from "@/hooks/useEsiProfile";
import { DEFAULT_PRIVATE_PROFILE } from "@/lib/client/profile-store";
import { planLimits } from "@/lib/constants/plans";
import type { PlanSlug } from "@/types/user";

const MOCK_PLAN: PlanSlug = "free";

export default function StudioPage() {
  const { projects, activityStats } = useWorkspaceData();
  const { profile, privateMoments, postMoment, deleteMoment } = useEsiProfile(projects);
  const limits = planLimits[MOCK_PLAN];

  const totalCommits = projects.reduce((sum, p) => sum + p.state_count, 0);
  const activeVaults = projects.filter((p) => p.state_count > 0).length;
  const studioNote = profile?.private?.studioNote ?? DEFAULT_PRIVATE_PROFILE.studioNote;

  return (
    <div className="esi-studio-page">
      <section className="esi-workspace-hero" aria-labelledby="studio-hero-heading">
        <div className="esi-workspace-hero__inner">
          <div>
            <p className="esi-studio__eyebrow">Design time machine</p>
            <h2 id="studio-hero-heading" className="esi-workspace-hero__display">
              Every save, on your timeline.
            </h2>
            <p className="esi-workspace-hero__lede">{studioNote}</p>
            <div className="esi-workspace-hero__chips">
              <span className="esi-workspace-hero__chip">
                <strong>{projects.length}</strong> vaults
              </span>
              <span className="esi-workspace-hero__chip">
                <strong>{totalCommits}</strong> commits
              </span>
              <span className="esi-workspace-hero__chip">
                <strong>{activeVaults}</strong> live timelines
              </span>
              <span className="esi-workspace-hero__chip">
                <strong>{activityStats.currentStreakDays}d</strong> pulse streak
              </span>
            </div>
          </div>
          <div className="esi-workspace-hero__actions">
            <Link href="/projects/new" className="esi-workspace__cta esi-workspace__cta--primary">
              Link vault
            </Link>
            <Link href="/download/desktop" className="esi-workspace__cta">
              Pair desktop
            </Link>
          </div>
        </div>
      </section>

      <StudioWorkspace
        projects={projects}
        privateProfile={profile?.private ?? DEFAULT_PRIVATE_PROFILE}
        privateMoments={privateMoments}
        plan={MOCK_PLAN}
        canCreateProject={projects.length < limits.projects}
        onPostMoment={postMoment}
        onDeleteMoment={deleteMoment}
      />
    </div>
  );
}
