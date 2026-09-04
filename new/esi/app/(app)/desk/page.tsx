import { DesktopDownloadExperience } from "@/components/desktop/DesktopDownloadExperience";
import { ESI_DESK } from "@/lib/copy/brand";
import "@/app/signup-chronicle.css";

export default function DeskPage() {
  return (
    <div className="esi-echo-page mx-auto max-w-3xl py-6">
      <section className="esi-echo-card">
        <h2 className="esi-echo-card__title">{ESI_DESK}</h2>
        <DesktopDownloadExperience variant="compact" />
      </section>
    </div>
  );
}
