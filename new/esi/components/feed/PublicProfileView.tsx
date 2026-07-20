import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import { Ii1ProfileView } from "@/components/feed/Ii1ProfileView";
import type { PublicProjectSummary } from "@/lib/portfolio/build-public-feed";
import type { EngagementReceivedCounts, SocialCounts, SocialStanceType } from "@/lib/social/relationship-types";
import type { PrivateProfile, ProfileMoment, PublicProfile, PublicPulseSummary } from "@/types/profile";

type PublicProfileViewProps = {
  profile: PublicProfile;
  privateProfile?: PrivateProfile;
  moments: ProfileMoment[];
  publicProjects: PublicProjectSummary[];
  isOwner?: boolean;
  pulsePublic?: boolean;
  pulse?: PublicPulseSummary | null;
  vaultLinkOverride?: string;
  initialSavedIds?: string[];
  initialLikedIds?: string[];
  pinnedProjectIds?: string[];
  socialCounts?: SocialCounts;
  engagementReceived?: EngagementReceivedCounts;
  viewerFollowing?: boolean;
  viewerStance?: SocialStanceType | null;
  canRelate?: boolean;
  viewerSignedIn?: boolean;
};

/** Every account (free or paid) gets the GitHub x Instagram hybrid profile. */
export function PublicProfileView({
  profile,
  privateProfile,
  moments,
  publicProjects,
  isOwner = false,
  pulsePublic = false,
  pulse = null,
  initialSavedIds,
  initialLikedIds,
  pinnedProjectIds,
  socialCounts,
  engagementReceived,
  viewerFollowing,
  viewerStance,
  canRelate,
  viewerSignedIn = false,
}: PublicProfileViewProps) {
  return (
    <Ii1DesktopShell active={isOwner ? "profile" : "explore"}>
      <Ii1ProfileView
        layout="side"
        profile={profile}
        privateProfile={privateProfile}
        moments={moments}
        publicProjects={publicProjects}
        isOwner={isOwner}
        pulse={pulse}
        pulsePublic={pulsePublic}
        initialSavedIds={initialSavedIds}
        initialLikedIds={initialLikedIds}
        pinnedProjectIds={pinnedProjectIds}
        socialCounts={socialCounts}
        engagementReceived={engagementReceived}
        viewerFollowing={viewerFollowing}
        viewerStance={viewerStance}
        canRelate={canRelate}
        viewerSignedIn={viewerSignedIn || isOwner}
      />
    </Ii1DesktopShell>
  );
}
