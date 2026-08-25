import Link from "next/link";
import { Ii1ProfileSettings } from "@/components/feed/Ii1ProfileSettings";
import { getCurrentUser } from "@/lib/auth/session";
import {
  ensureProfileForUser,
  getProfileByUserId,
  profileNeedsOnboarding,
} from "@/lib/db/profiles";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";

export const dynamic = "force-dynamic";

export default async function ExploreProfileSettingsPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="ii1-profile ii1-profile--setup">
        <h1 className="ii1-profile__setup-title">Settings and activity</h1>
        <p className="ii1-profile__setup-lede">Sign in to manage your II.I account and preferences.</p>
        <Link
          href={ii1WelcomeHref({ tab: "signin", next: "/explore/profile/settings" })}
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
        <p className="ii1-profile__setup-lede">Finish profile setup before opening settings.</p>
        <Link href="/welcome?next=/explore/profile/settings" className="ii1-profile__btn ii1-profile__btn--primary">
          Set up profile
        </Link>
      </div>
    );
  }

  return <Ii1ProfileSettings />;
}
