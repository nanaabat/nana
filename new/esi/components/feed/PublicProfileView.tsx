import { BrandProfileSignupAsk } from "@/components/feed/BrandProfileSignupAsk";
import { Ii1ProfileView } from "@/components/feed/Ii1ProfileView";
import { VaultverseProfileView } from "@/components/projects/VaultverseProfileView";
import { isBrandProfileSignupHandle } from "@/lib/profile/brand-profile-signup";
import type { PublicProjectSummary } from "@/lib/portfolio/build-public-feed";
import type { SocialCounts, SocialStanceType } from "@/lib/social/relationship-types";
import type { PrivateProfile, ProfileMoment, PublicProfile, PublicPulseSummary } from "@/types/profile";

type PublicProfileViewProps = {
  profile: PublicProfile;
  privateProfile?: PrivateProfile;
  moments: ProfileMoment[];
  taggedMoments?: ProfileMoment[];
  publicProjects: PublicProjectSummary[];
  isOwner?: boolean;
  pulsePublic?: boolean;
  pulse?: PublicPulseSummary | null;
  vaultLinkOverride?: string;
  initialSavedIds?: string[];
  initialLikedIds?: string[];
  pinnedProjectIds?: string[];
  socialCounts?: SocialCounts;
  viewerFollowing?: boolean;
  viewerStance?: SocialStanceType | null;
  canRelate?: boolean;
  viewerSignedIn?: boolean;
  /** vault = Vaultverse profile; ii1 = II.I social profile (default). */
  surface?: "ii1" | "vault";
};

/** Product-split profile: Vaultverse on vault host, II.I elsewhere. */
export function PublicProfileView({
  profile,
  privateProfile,
  moments,
  taggedMoments,
  publicProjects,
  isOwner = false,
  pulsePublic = false,
  pulse = null,
  initialSavedIds,
  initialLikedIds,
  pinnedProjectIds,
  socialCounts,
  viewerFollowing,
  viewerStance,
  canRelate,
  viewerSignedIn = false,
  surface = "ii1",
}: PublicProfileViewProps) {
  const signupAsk =
    !viewerSignedIn && !isOwner && isBrandProfileSignupHandle(profile.handle) ? (
      <BrandProfileSignupAsk handle={profile.handle} />
    ) : null;

  if (surface === "vault") {
    return (
      <>
        <VaultverseProfileView
          profile={profile}
          publicProjects={publicProjects}
          isOwner={isOwner}
          timeMachineMark={Boolean(profile.timeMachineMark)}
        />
        {signupAsk}
      </>
    );
  }

  return (
    <>
    <Ii1ProfileView
      layout="side"
      profile={profile}
      privateProfile={privateProfile}
      moments={moments}
      taggedMoments={taggedMoments}
      publicProjects={publicProjects}
      isOwner={isOwner}
      pulse={pulse}
      pulsePublic={pulsePublic}
      initialSavedIds={initialSavedIds}
      initialLikedIds={initialLikedIds}
      pinnedProjectIds={pinnedProjectIds}
      socialCounts={socialCounts}
      viewerFollowing={viewerFollowing}
      viewerStance={viewerStance}
      canRelate={canRelate}
      viewerSignedIn={viewerSignedIn || isOwner}
    />
      {signupAsk}
    </>
  );
}
