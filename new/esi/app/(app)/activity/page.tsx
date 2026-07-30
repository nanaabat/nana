"use client";

import { EsiPulsePanel } from "@/components/feed/EsiPulsePanel";
import { useWorkspaceData } from "@/hooks/useWorkspaceData";

export default function ActivityPage() {
  const { hasProjects, activityStats, activityTotal, activityDays } = useWorkspaceData();

  return (
    <div className="esi-pulse-page">
      <EsiPulsePanel
        hasProjects={hasProjects}
        activityTotal={activityTotal}
        activityDays={activityDays}
        activityStats={activityStats}
      />
    </div>
  );
}
