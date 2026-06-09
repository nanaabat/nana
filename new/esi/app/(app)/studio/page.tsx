"use client";

import Link from "next/link";
import { StudioWorkspace } from "@/components/studio/StudioWorkspace";
import { useWorkspaceData } from "@/hooks/useWorkspaceData";
import { useEsiProfile } from "@/hooks/useEsiProfile";
import { DEFAULT_PRIVATE_PROFILE } from "@/lib/client/profile-store";
import type { PlanSlug } from "@/types/user";

const MOCK_PLAN: PlanSlug = "free";

export default function StudioPage() {
  const { projects } = useWorkspaceData();
  const { profile, privateMoments, postMoment, deleteMoment } = useEsiProfile(projects);

  return (
    <div>
      <div className="esi-feed__mode-banner esi-feed__mode-banner--studio">
        <div>
          <p className="esi-feed__mode-label">Private studio</p>
          <p className="esi-feed__mode-copy">
            Vaults, Chronicle, desktop pairing — the machinery behind your public feed.
          </p>
        </div>
        <Link href="/dashboard" className="esi-feed__mode-link">
          View public profile →
        </Link>
      </div>

      <StudioWorkspace
        projects={projects}
        privateProfile={profile?.private ?? DEFAULT_PRIVATE_PROFILE}
        privateMoments={privateMoments}
        plan={MOCK_PLAN}
        onPostMoment={postMoment}
        onDeleteMoment={deleteMoment}
      />
    </div>
  );
}
