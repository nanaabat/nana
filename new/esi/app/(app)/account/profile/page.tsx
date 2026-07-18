import Link from "next/link";
import { ProfileDualPreview } from "@/components/settings/ProfileDualPreview";
import { ProfileSettings } from "@/components/settings/ProfileSettings";
import { AccountSettingsShell } from "@/components/settings/AccountSettingsShell";

export default function AccountProfilePage() {
  return (
    <AccountSettingsShell
      title="General"
      description="Your account, plan, and how you appear across the time machine. Same settings shape as Esi Desk."
    >
      <div className="esi-account-settings__stack">
        <ProfileSettings />
        <div className="esi-account-settings__group">
          <p className="esi-account-settings__group-label">Desktop</p>
          <div className="esi-account-settings__row">
            <div className="esi-account-settings__row-text">
              <p className="esi-account-settings__row-title">Esi Desk</p>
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
        <details className="esi-account-settings__details">
          <summary>Portfolio preview</summary>
          <div className="esi-account-settings__details-body">
            <ProfileDualPreview />
          </div>
        </details>
      </div>
    </AccountSettingsShell>
  );
}
