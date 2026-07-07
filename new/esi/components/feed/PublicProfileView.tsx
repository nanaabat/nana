import { PortfolioExperience } from "@/components/feed/PortfolioExperience";
import type { PublicProjectSummary } from "@/lib/portfolio/build-public-feed";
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
};

export function PublicProfileView({
  profile,
  privateProfile,
  moments,
  publicProjects,
  isOwner = false,
  pulsePublic = false,
  pulse = null,
  vaultLinkOverride,
}: PublicProfileViewProps) {
  return (
    <PortfolioExperience
      profile={profile}
      privateProfile={privateProfile}
      moments={moments}
      publicProjects={publicProjects}
      isOwner={isOwner}
      pulsePublic={pulsePublic}
      pulse={pulse}
      vaultLinkOverride={vaultLinkOverride}
      variant="public"
    />
  );
}
