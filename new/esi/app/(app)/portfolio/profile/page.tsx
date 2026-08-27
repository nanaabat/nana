import Link from "next/link";
import { redirect } from "next/navigation";
import { Ii1ProfileView } from "@/components/feed/Ii1ProfileView";
import { PortfolioIi1Frame } from "@/components/portfolio/PortfolioIi1Frame";
import { getCurrentUser } from "@/lib/auth/session";
import { listLikedIds, listSavedIds, enrichMomentsWithEngagement } from "@/lib/db/ii1-engagement";
import { getPublicPulseSummary } from "@/lib/db/public-pulse";
import {
  ensureProfileForUser,
  getProfileByUserId,
  listPublicMomentsForUser,
  listTaggedMomentsForUser,
  listProfileProjectsForViewer,
  profileNeedsOnboarding,
} from "@/lib/db/profiles";
import { enrichProjectsWithVaultDisplayMedia } from "@/lib/morpho/vault-display-media";
import { emptySocialCounts, getSocialCountsForUser } from "@/lib/db/social-edges";

export const dynamic = "force-dynamic";

/**
 * Portfolio Profile: II.I profile UI inside workspace Portfolio chrome.
 * Does not redirect to /explore or /u/[handle].
 */
export default async function PortfolioProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/portfolio/profile");

  await ensureProfileForUser(user);
  const row = await getProfileByUserId(user.id);

  if (!row || (await profileNeedsOnboarding(user.id))) {
    return (
      <PortfolioIi1Frame>
        <div className="ii1-profile ii1-profile--setup">
          <h1 className="ii1-profile__setup-title">Set up your profile</h1>
          <p className="ii1-profile__setup-lede">
            Pick your handle and choose how people see your posts and vaults. This stays in Portfolio;
            your public Explore page is separate.
          </p>
          <Link
            href="/welcome?next=/portfolio/profile"
            className="ii1-profile__btn ii1-profile__btn--primary"
          >
            Set up profile
          </Link>
        </div>
      </PortfolioIi1Frame>
    );
  }

  const [momentsRaw, taggedRaw, publicProjectsRaw, pulse, initialSavedIds, initialLikedIds, socialCounts] =
    await Promise.all([
      listPublicMomentsForUser(row.user_id),
      listTaggedMomentsForUser(row.user_id),
      listProfileProjectsForViewer(row.user_id, { viewerIsOwner: true }),
      getPublicPulseSummary(row.user_id).catch(() => null),
      listSavedIds(user.id).catch(() => [] as string[]),
      listLikedIds(user.id).catch(() => [] as string[]),
      getSocialCountsForUser(row.user_id).catch(() => emptySocialCounts()),
    ]);

  const moments = await enrichMomentsWithEngagement(momentsRaw);
  const taggedMoments = await enrichMomentsWithEngagement(taggedRaw);
  const publicProjects = enrichProjectsWithVaultDisplayMedia(publicProjectsRaw, [
    ...moments,
    ...taggedMoments,
  ]);

  return (
    <PortfolioIi1Frame>
      <Ii1ProfileView
        layout="stacked"
        profile={{
          handle: row.handle,
          displayName: row.display_name,
          bio: row.bio,
          tagline: row.tagline,
          avatarUrl: row.avatar_url ?? undefined,
          pulseNote: row.pulse_note || undefined,
          avatarObjectPosition: row.avatar_object_position || "50% 50%",
        }}
        privateProfile={{
          studioNote: row.studio_note,
          defaultVaultVisibility: row.default_vault_visibility,
          pulsePublic: row.pulse_public,
        }}
        moments={moments}
        taggedMoments={taggedMoments}
        publicProjects={publicProjects}
        isOwner
        pulsePublic={row.pulse_public}
        pulse={pulse}
        initialSavedIds={initialSavedIds}
        initialLikedIds={initialLikedIds}
        pinnedProjectIds={row.pinned_project_ids ?? []}
        createHref="/portfolio/post"
        socialCounts={socialCounts}
        viewerSignedIn
      />
    </PortfolioIi1Frame>
  );
}
