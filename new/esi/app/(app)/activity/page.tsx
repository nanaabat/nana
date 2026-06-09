"use client";

import { EsiPulsePanel } from "@/components/feed/EsiPulsePanel";
import { useWorkspaceData } from "@/hooks/useWorkspaceData";

export default function ActivityPage() {
  const { hasProjects, activityStats, activityTotal, activityDays } = useWorkspaceData();

  return (
    <div className="esi-pulse-page">
      <section className="esi-workspace-hero" aria-labelledby="pulse-hero-heading">
        <p className="esi-studio__eyebrow">Rhythm</p>
        <h2 id="pulse-hero-heading" className="esi-workspace-hero__display">
          Esi pulse
        </h2>
        <p className="esi-workspace-hero__lede">
          Days your timeline moved — commits, vaults, and the heartbeat of your Chronicle.
        </p>
      </section>

      <EsiPulsePanel
        hasProjects={hasProjects}
        activityTotal={activityTotal}
        activityDays={activityDays}
        activityStats={activityStats}
      />
    </div>
  );
}
