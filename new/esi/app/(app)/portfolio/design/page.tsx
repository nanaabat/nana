import { ProfileDualPreview } from "@/components/settings/ProfileDualPreview";
import { ProfileSettings } from "@/components/settings/ProfileSettings";

/** Design how your public portfolio and vaults appear. */
export default function PortfolioDesignPage() {
  return (
    <div className="esi-account-panel">
      <p className="esi-account-panel__lede">
        Choose how people see your profile, posts, and which vaults stay public or private.
      </p>
      <div className="esi-account-panel__stack">
        <ProfileDualPreview />
        <ProfileSettings />
      </div>
    </div>
  );
}
