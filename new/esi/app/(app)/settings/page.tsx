import { DesktopDownloadCard } from "@/components/desktop/DesktopDownloadCard";
import { ProfileDualPreview } from "@/components/settings/ProfileDualPreview";
import { ProfileSettings } from "@/components/settings/ProfileSettings";

export default function SettingsPage() {
  return (
    <div className="esi-settings-page space-y-10">
      <div>
        <h2 className="text-lg font-semibold text-[var(--esi-text)]">Settings</h2>
        <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
          Public portfolio, private studio, and desktop pairing.
        </p>
      </div>

      <ProfileDualPreview />

      <ProfileSettings />

      <div className="max-w-xl">
        <DesktopDownloadCard />
      </div>
    </div>
  );
}

