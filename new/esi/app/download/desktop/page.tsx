import type { Metadata } from "next";
import { DesktopDownloadExperience } from "@/components/desktop/DesktopDownloadExperience";
import { ESI_DESK } from "@/lib/copy/brand";

export const metadata: Metadata = {
  title: `Download ${ESI_DESK}`,
  description: `Download ${ESI_DESK} for Windows — pair a project folder and sync every save to your Chronicle.`,
};

export default function DownloadDesktopPage() {
  return (
    <main className="esi-download-desktop-page mx-auto min-h-[70vh] max-w-md px-6 py-16">
      <DesktopDownloadExperience variant="full" />
    </main>
  );
}
