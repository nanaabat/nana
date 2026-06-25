import { LandingAppleLead } from "@/components/landing/LandingAppleLead";
import { landing } from "@/components/landing/landing-content";
import { DesktopDownloadExperience } from "@/components/desktop/DesktopDownloadExperience";
import { EsiDeskShowcase } from "@/components/desktop/EsiDeskShowcase";

export function DesktopDownloadCard() {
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
