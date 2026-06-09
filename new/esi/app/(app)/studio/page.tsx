"use client";

import Link from "next/link";
import { PrivateProfileHeader } from "@/components/settings/PrivateProfileHeader";
import { StudioWorkspace } from "@/components/studio/StudioWorkspace";
import { useWorkspaceData } from "@/hooks/useWorkspaceData";
import { useEsiProfile } from "@/hooks/useEsiProfile";
import { DEFAULT_PRIVATE_PROFILE, DEFAULT_PUBLIC_PROFILE } from "@/lib/client/profile-store";
import type { PlanSlug } from "@/types/user";

const MOCK_PLAN: PlanSlug = "free";

export default function StudioPage() {
  const { projects } = useWorkspaceData();
  const { profile, publicUrl, privateMoments, postMoment, deleteMoment } = useEsiProfile(projects);
  const publicProfile = profile?.public ?? DEFAULT_PUBLIC_PROFILE;
  const privateVaults = projects.filter((p) => p.visibility !== "public").length;

  return (
    <div className="esi-feed">
      <div className="esi-feed__mode-banner esi-feed__mode-banner--studio">
        <div>
          <p className="esi-feed__mode-label">Private studio</p>
          <p className="esi-feed__mode-copy">
            Your time machine — Chronicle timeline, vaults, and desktop pairing behind the public feed.
          </p>
        </div>
        <div className="esi-feed__mode-links">
          <Link href="/dashboard" className="esi-feed__mode-link">
            Public feed →
          </Link>
          {publicUrl ? (
            <Link href={publicUrl} className="esi-feed__mode-link" target="_blank" rel="noopener noreferrer">
              Visitor view →
            </Link>
          ) : null}
        </div>
      </div>

      <PrivateProfileHeader
        publicProfile={publicProfile}
        privateProfile={profile?.private ?? DEFAULT_PRIVATE_PROFILE}
        publicUrl={publicUrl}
        stats={{
          vaults: projects.length,
          privateMoments: privateMoments.length,
          privateVaults,
        }}
      />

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
