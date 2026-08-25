import Link from "next/link";
import { Ii1ProfileArchiveList } from "@/components/feed/Ii1ProfileArchiveList";
import { getCurrentUser } from "@/lib/auth/session";
import {
  ensureProfileForUser,
  getProfileByUserId,
  listMomentsForUser,
  profileNeedsOnboarding,
} from "@/lib/db/profiles";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

export const dynamic = "force-dynamic";

export default async function ExploreProfileArchivePage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="ii1-profile ii1-profile--setup">
        <h1 className="ii1-profile__setup-title">Archive</h1>
        <p className="ii1-profile__setup-lede">Sign in to view archived posts.</p>
        <Link
          href={ii1WelcomeHref({ tab: "signin", next: "/explore/profile/archive" })}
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
        <p className="ii1-profile__setup-lede">Finish profile setup before managing your archive.</p>
        <Link href="/welcome?next=/explore/profile/archive" className="ii1-profile__btn ii1-profile__btn--primary">
          Set up profile
        </Link>
      </div>
    );
  }

  const moments = await listMomentsForUser(row.user_id, { archivedOnly: true, limit: 120 });

  return (
    <Ii1ProfileArchiveList
      profile={{
        handle: row.handle,
        displayName: row.display_name,
        bio: row.bio,
        tagline: row.tagline,
        avatarUrl: sanitizeAvatarUrl(row.avatar_url) ?? undefined,
        avatarObjectPosition: row.avatar_object_position || "50% 50%",
      }}
      moments={moments}
    />
  );
}
