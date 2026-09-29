import Link from "next/link";
import "@/app/account-profile.css";
import { ProfileDualPreview } from "@/components/settings/ProfileDualPreview";
import { ProfileSettings } from "@/components/settings/ProfileSettings";
import { AccountSettingsShell } from "@/components/settings/AccountSettingsShell";

export default function AccountProfilePage() {
  return (
    <AccountSettingsShell
      className="esi-account-settings--profile"
      title="Profile"
      description="Username and photo. Your view is the II.I profile and the Vaurs profile, side by side."
    >
      <div className="esi-account-settings__stack">
        <ProfileSettings variant="identity" />
        <div className="esi-account-settings__group">
          <p className="esi-account-settings__group-label">Your view</p>
          <ProfileDualPreview variant="your-view" />
        </div>
        <div className="esi-account-settings__group">
          <p className="esi-account-settings__group-label">Desktop</p>
          <div className="esi-account-settings__row esi-account-settings__row--solo">
            <div className="esi-account-settings__row-text">
              <p className="esi-account-settings__row-title">Desk</p>
              <p className="esi-account-settings__row-desc">
                Download and pair Desk with this account. Opens the Desktop settings pane.
              </p>
            </div>
            <div className="esi-account-settings__row-actions">
              <Link href="/account/desktop" className="esi-account-settings__btn">
                Open Desktop
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AccountSettingsShell>
  );
}
