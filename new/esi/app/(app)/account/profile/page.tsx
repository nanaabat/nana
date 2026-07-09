import { DesktopDownloadCard } from "@/components/desktop/DesktopDownloadCard";
import { ProfileDualPreview } from "@/components/settings/ProfileDualPreview";
import { ProfileSettings } from "@/components/settings/ProfileSettings";

export default function AccountProfilePage() {
  return (
    <div className="esi-account-panel">
      <p className="esi-account-panel__lede">
        Public portfolio, private studio identity, and how you appear across the time machine.
      </p>
      <div className="esi-account-panel__stack">
        <ProfileDualPreview />
        <ProfileSettings />
        <div className="esi-account-panel__aside">
          <DesktopDownloadCard />
        </div>
      </div>
    </div>
  );
}
