import Link from "next/link";
import { DesktopDownloadExperience } from "@/components/desktop/DesktopDownloadExperience";

export default function DownloadDesktopPage() {
  return (
    <div className="esi-download-desktop-page space-y-8">
      <div className="flex flex-wrap items-center gap-3 text-sm text-[var(--esi-text-muted)]">
        <Link
          href="/settings"
          className="font-medium text-[var(--esi-text)] underline-offset-2 hover:underline"
        >
          ← Back to Settings
        </Link>
      </div>

      <DesktopDownloadExperience variant="full" />
    </div>
  );
}
