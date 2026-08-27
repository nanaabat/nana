import Link from "next/link";
import { Ii1ProfileView } from "@/components/feed/Ii1ProfileView";
import { getCurrentUser } from "@/lib/auth/session";
import { listLikedIds, listSavedIds, enrichMomentsWithEngagement } from "@/lib/db/ii1-engagement";
import { getPublicPulseSummary } from "@/lib/db/public-pulse";
import {
  ensureProfileForUser,
  getProfileByUserId,
  listMomentsForUser,
  listTaggedMomentsForUser,
  listProfileProjectsForViewer,
  profileNeedsOnboarding,
} from "@/lib/db/profiles";
import { enrichProjectsWithVaultDisplayMedia } from "@/lib/morpho/vault-display-media";
import { emptySocialCounts, getSocialCountsForUser } from "@/lib/db/social-edges";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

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
            Sign in to see your posts, pulse, and pins here, without leaving Explore.
          </p>
          <Link
            href={ii1WelcomeHref({ tab: "signin", next: "/explore/profile" })}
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
            Pick your handle and choose how people see your posts and vaults. This stays in Explore.
          </p>
          <Link href="/welcome?next=/explore/profile" className="ii1-profile__btn ii1-profile__btn--primary">
            Set up profile
          </Link>
        </div>
    );
  }

  const [momentsRaw, taggedRaw, publicProjectsRaw, pulse, initialSavedIds, initialLikedIds, socialCounts] =
    await Promise.all([
      listMomentsForUser(row.user_id, { limit: 120 }),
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
    <Ii1ProfileView
        layout="side"
        profile={{
          handle: row.handle,
          displayName: row.display_name,
          bio: row.bio,
          tagline: row.tagline,
          avatarUrl: sanitizeAvatarUrl(row.avatar_url) ?? undefined,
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
        createHref="/explore/create"
        socialCounts={socialCounts}
        viewerSignedIn
      />
  );
}
