"use client";

import { LandingAppleLead } from "@/components/landing-aba/LandingAppleLead";
import { landing } from "@/components/landing-aba/landing-content";
import { DesktopCompareBento } from "@/components/desktop/DesktopCompareBento";
import { DesktopDownloadExperience } from "@/components/desktop/DesktopDownloadExperience";
import { EsiDeskShowcase } from "@/components/desktop/EsiDeskShowcase";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";

export function DesktopDownloadCard() {
  const theme = useEsiTheme();

  if (theme === "dark") {
    return <DesktopCompareBento />;
  }

  return (
    <div className="esi-desk-card">
      <div className="esi-desk-card__copy">
        <LandingAppleLead strong={`${landing.desktop.title}.`} soft={landing.desktop.line} />
        <DesktopDownloadExperience variant="compact" />
      </div>
      <EsiDeskShowcase />
    </div>
  );
}
