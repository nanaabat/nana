import { redirect } from "next/navigation";
import { PortfolioIi1Frame } from "@/components/portfolio/PortfolioIi1Frame";
import { ProfileDualPreview } from "@/components/settings/ProfileDualPreview";
import { ProfileSettings } from "@/components/settings/ProfileSettings";
import { getCurrentUser } from "@/lib/auth/session";
import { ensureProfileForUser, profileNeedsOnboarding } from "@/lib/db/profiles";

/** Design how your public portfolio and vaults appear. */
export default async function PortfolioDesignPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/portfolio/design");

  await ensureProfileForUser(user);
  if (await profileNeedsOnboarding(user.id)) {
    redirect("/welcome?next=/portfolio/design");
  }

  return (
    <PortfolioIi1Frame>
      <div className="ii1-design">
        <header className="ii1-design__head">
          <h1 className="ii1-design__title">Design profile</h1>
          <p className="ii1-design__lede">
            Choose how people see your profile, posts, and which vaults stay public or private.
          </p>
        </header>

        <div className="ii1-design__stack">
          <ProfileDualPreview />
          <ProfileSettings />
        </div>
      </div>
    </PortfolioIi1Frame>
  );
}
