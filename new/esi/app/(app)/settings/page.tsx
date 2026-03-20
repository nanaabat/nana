import { DesktopDownloadCard } from "@/components/desktop/DesktopDownloadCard";

export default function SettingsPage() {
  return (
    <div className="esi-settings-page space-y-8">
      <div>
        <h2 className="text-lg font-semibold text-[var(--esi-text)]">Settings</h2>
        <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
          Account and app preferences.
        </p>
      </div>

      {/* Desktop download entry point (Windows) */}
      <div className="max-w-xl">
        {/** Server Component can render Client Components */}
        <DesktopDownloadCard />
      </div>
    </div>
  );
}

