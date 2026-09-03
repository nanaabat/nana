import { DesktopDownloadExperience } from "@/components/desktop/DesktopDownloadExperience";
import { ESI_DESK } from "@/lib/copy/brand";
import "@/app/signup-chronicle.css";

export default function DeskPage() {
  return (
    <div className="esi-echo-page mx-auto max-w-3xl py-6">
      <section className="esi-echo-card">
        <p className="esi-echo-card__eyebrow">{ESI_DESK}</p>
        <h2 className="esi-echo-card__title">Companion on this PC</h2>
        <p className="esi-echo-card__body">Desktop app for vaults and Chronicle.</p>
        <DesktopDownloadExperience variant="compact" />
      </section>
    </div>
  );
}
