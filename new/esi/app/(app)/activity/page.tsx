"use client";

import Link from "next/link";
import { EsiPulsePanel } from "@/components/feed/EsiPulsePanel";
import { useWorkspaceData } from "@/hooks/useWorkspaceData";

export default function ActivityPage() {
  const { hasProjects, activityStats, activityTotal, activityDays } = useWorkspaceData();

  return (
    <div className="esi-feed flex flex-col gap-6">
      <div className="esi-feed__mode-banner">
        <div>
          <p className="esi-feed__mode-label">Esi pulse</p>
          <p className="esi-feed__mode-copy">
            Your timeline rhythm — commits and vault activity in one monochrome grid.
          </p>
        </div>
        <Link href="/dashboard" className="esi-feed__mode-link">
          View on public feed →
        </Link>
      </div>

      <EsiPulsePanel
        hasProjects={hasProjects}
        activityTotal={activityTotal}
        activityDays={activityDays}
        activityStats={activityStats}
      />
    </div>
  );
}
