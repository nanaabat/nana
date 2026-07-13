import Link from "next/link";
import { redirect } from "next/navigation";
import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import { Ii1ProfileView } from "@/components/feed/Ii1ProfileView";
import { getCurrentUser } from "@/lib/auth/session";
import { listLikedIds, listSavedIds } from "@/lib/db/ii1-engagement";
import { getPublicPulseSummary } from "@/lib/db/public-pulse";
import {
  ensureProfileForUser,
  getProfileByUserId,
  listPublicMomentsForUser,
  listPublicProjectsForUser,
} from "@/lib/db/profiles";

export const dynamic = "force-dynamic";

/**
 * Explore Profile tab: same II.I profile UI inside the Explore icon shell.
 * Does not redirect to /u/[handle].
 */
export default async function ExploreProfilePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/explore/profile");
  }

  await ensureProfileForUser(user);
  const row = await getProfileByUserId(user.id);

  if (!row?.handle) {
    return (
      <Ii1DesktopShell active="profile">
        <div className="ii1-profile ii1-profile--setup">
          <h1 className="ii1-profile__setup-title">Set up your profile</h1>
          <p className="ii1-profile__setup-lede">
            Claim a handle and choose how people see your posts and vaults. This stays in Explore.
          </p>
          <Link href="/welcome?next=/explore/profile" className="ii1-profile__btn ii1-profile__btn--primary">
            Continue setup
          </Link>
        </div>
      </Ii1DesktopShell>
    );
  }

  const [moments, publicProjects, pulse, initialSavedIds, initialLikedIds] = await Promise.all([
    listPublicMomentsForUser(row.user_id),
    listPublicProjectsForUser(row.user_id),
    getPublicPulseSummary(row.user_id).catch(() => null),
    listSavedIds(user.id).catch(() => [] as string[]),
    listLikedIds(user.id).catch(() => [] as string[]),
  ]);

  return (
    <Ii1DesktopShell active="profile">
      <Ii1ProfileView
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
      />
    </Ii1DesktopShell>
  );
}
