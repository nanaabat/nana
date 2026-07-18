import { AccountDesktopPanel } from "@/components/desktop/AccountDesktopPanel";
import { AccountSettingsShell } from "@/components/settings/AccountSettingsShell";
import "@/app/signup-chronicle.css";

export default function AccountDesktopPage() {
  return (
    <AccountSettingsShell
      title="Desktop"
      description="Download Esi Desk, pair a folder, and keep Chronicle in sync with this account."
    >
      <AccountDesktopPanel />
    </AccountSettingsShell>
  );
}
