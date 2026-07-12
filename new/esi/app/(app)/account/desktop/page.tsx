import { DesktopDownloadCard } from "@/components/desktop/DesktopDownloadCard";

export default function AccountDesktopPage() {
  return (
    <div className="esi-account-panel">
      <p className="esi-account-panel__lede">
        Pair Esi desk with your account. Chronicle sync depends on your plan; see usage limits for what Free includes.
      </p>
      <div className="esi-account-panel__aside esi-account-panel__aside--wide">
        <DesktopDownloadCard />
      </div>
    </div>
  );
}
