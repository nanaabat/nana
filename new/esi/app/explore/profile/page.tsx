import Link from "next/link";
import { Ii1ProfileView } from "@/components/feed/Ii1ProfileView";
import { getCurrentUser } from "@/lib/auth/session";
import { listLikedIds, listSavedIds, enrichMomentsWithEngagement, getProfileEngagementReceived } from "@/lib/db/ii1-engagement";
import { getPublicPulseSummary } from "@/lib/db/public-pulse";
import {
  ensureProfileForUser,
  getProfileByUserId,
  listPublicMomentsForUser,
  listPublicProjectsForUser,
  profileNeedsOnboarding,
} from "@/lib/db/profiles";
import { emptySocialCounts, getSocialCountsForUser } from "@/lib/db/social-edges";

export const dynamic = "force-dynamic";

/**
 * Explore Profile tab always stays inside the icon shell.
 * No redirects to /login or /u/[handle] — show in-tab prompts instead.
 */
export default async function ExploreProfilePage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="ii1-profile ii1-profile--setup">
          <h1 className="ii1-profile__setup-title">Your profile</h1>
          <p className="ii1-profile__setup-lede">
            Sign in to see your posts, pulse, and pins here — without leaving Explore.
          </p>
          <Link
            href="/login?next=/explore/profile"
            className="ii1-profile__btn ii1-profile__btn--primary"
          >
            Sign in
          </Link>
        </div>
    );
  }

  await ensureProfileForUser(user);
  const row = await getProfileByUserId(user.id);

  if (!row || (await profileNeedsOnboarding(user.id))) {
    return (
      <div className="ii1-profile ii1-profile--setup">
          <h1 className="ii1-profile__setup-title">Set up your profile</h1>
          <p className="ii1-profile__setup-lede">
            Claim a handle and choose how people see your posts and vaults. This stays in Explore.
          </p>
          <Link href="/welcome?next=/explore/profile" className="ii1-profile__btn ii1-profile__btn--primary">
            Set up profile
          </Link>
        </div>
    );
  }

  const [momentsRaw, publicProjects, pulse, initialSavedIds, initialLikedIds, socialCounts, engagementReceived] =
    await Promise.all([
      listPublicMomentsForUser(row.user_id),
      listPublicProjectsForUser(row.user_id),
      getPublicPulseSummary(row.user_id).catch(() => null),
      listSavedIds(user.id).catch(() => [] as string[]),
      listLikedIds(user.id).catch(() => [] as string[]),
      getSocialCountsForUser(row.user_id).catch(() => emptySocialCounts()),
      getProfileEngagementReceived(row.user_id).catch(() => ({
        likesReceived: 0,
        savesReceived: 0,
        repostsReceived: 0,
        forksReceived: 0,
      })),
    ]);

  const moments = await enrichMomentsWithEngagement(momentsRaw);

  return (
    <Ii1ProfileView
        layout="side"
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
        publicProjects={publicProjects}
        isOwner
        pulsePublic={row.pulse_public}
        pulse={pulse}
        initialSavedIds={initialSavedIds}
        initialLikedIds={initialLikedIds}
        pinnedProjectIds={row.pinned_project_ids ?? []}
        createHref="/explore/create"
        socialCounts={socialCounts}
        engagementReceived={engagementReceived}
        viewerSignedIn
      />
  );
}
