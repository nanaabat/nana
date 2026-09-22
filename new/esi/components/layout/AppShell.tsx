import { VaultPwaRegister } from "@/components/projects/VaultPwaRegister";
import { WorkspaceHeader } from "./WorkspaceHeader";
import { WorkspaceRail } from "./WorkspaceRail";
import { WorkspaceFrame } from "./WorkspaceFrame";
import { DashboardRail } from "./DashboardRail";
import { AdminFolderRail } from "./AdminFolderRail";
import { LoungeFolderRail } from "./LoungeFolderRail";
import { ProductFolderRail } from "./ProductFolderRail";
import { VaultFolderRail } from "./VaultFolderRail";
import type { WorkspaceSectionTab } from "./WorkspaceSectionTabs";
import type { WorkspaceChromeMode } from "@/lib/workspace/nav";

interface AppShellProps {
  children: React.ReactNode;
  eyebrow?: string;
  pageTitle: string;
  primaryAction?: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
  userDisplayName: string;
  userEmail: string;
  planLabel: string;
  appVersion: string;
  isAdmin?: boolean;
  isBetaEngineer?: boolean;
  chromeMode?: WorkspaceChromeMode;
  sectionTabs?: WorkspaceSectionTab[];
  sectionTabsLabel?: string;
  showBetaHub?: boolean;
  /** vault.tryesi.com standalone app shell. */
  vaultApp?: boolean;
  /** Vault detail: full-bleed canvas, folder rail keeps project name + profile. */
  vaultDetail?: boolean;
}

function isFolderChrome(mode: WorkspaceChromeMode): boolean {
  return (
    mode === "dashboard" ||
    mode === "admin" ||
    mode === "lounge" ||
    mode === "nested" ||
    mode === "chronicle" ||
    mode === "vault" ||
    mode === "portfolio" ||
    mode === "models" ||
    mode === "dood" ||
    mode === "desk"
  );
}

export function AppShell({
  children,
  eyebrow,
  pageTitle,
  primaryAction,
  secondaryAction,
  userDisplayName,
  userEmail,
  planLabel,
  appVersion,
  isAdmin = false,
  isBetaEngineer = false,
  showBetaHub = false,
  chromeMode = "standard",
  sectionTabs,
  sectionTabsLabel,
  vaultApp = false,
  vaultDetail = false,
}: AppShellProps) {
  const folder = isFolderChrome(chromeMode);

  let rail: React.ReactNode = null;
  if (chromeMode === "dashboard") {
    rail = (
      <DashboardRail
        userName={userDisplayName}
        userEmail={userEmail}
        planLabel={planLabel}
        appVersion={appVersion}
        isAdmin={isAdmin}
      />
    );
  } else if (chromeMode === "admin" || chromeMode === "nested") {
    rail = (
      <AdminFolderRail
        userName={userDisplayName}
        userEmail={userEmail}
        planLabel={planLabel}
        appVersion={appVersion}
      />
    );
  } else if (chromeMode === "lounge") {
    rail = (
      <LoungeFolderRail
        userName={userDisplayName}
        userEmail={userEmail}
        planLabel={planLabel}
        appVersion={appVersion}
        isAdmin={isAdmin}
      />
    );
  } else if (chromeMode === "vault") {
    rail = (
      <VaultFolderRail
        userName={userDisplayName}
        userEmail={userEmail}
        planLabel={planLabel}
        appVersion={appVersion}
        isAdmin={isAdmin}
      />
    );
  } else if (
    chromeMode === "chronicle" ||
    chromeMode === "portfolio" ||
    chromeMode === "models" ||
    chromeMode === "dood" ||
    chromeMode === "desk"
  ) {
    rail = (
      <ProductFolderRail
        folder={chromeMode}
        userName={userDisplayName}
        userEmail={userEmail}
        planLabel={planLabel}
        appVersion={appVersion}
        isAdmin={isAdmin}
      />
    );
  } else {
    rail = (
      <WorkspaceRail
        userName={userDisplayName}
        userEmail={userEmail}
        planLabel={planLabel}
        appVersion={appVersion}
        isAdmin={isAdmin}
        isBetaEngineer={isBetaEngineer}
        showBetaHub={showBetaHub}
      />
    );
  }

  return (
    <WorkspaceFrame
      chromeMode={chromeMode}
      rail={rail}
      vaultApp={vaultApp}
      vaultDetail={vaultDetail}
    >
      {vaultApp ? <VaultPwaRegister /> : null}
      <WorkspaceHeader
        eyebrow={eyebrow}
        title={pageTitle}
        primaryAction={primaryAction}
        secondaryAction={secondaryAction}
        tabs={sectionTabs}
        tabsLabel={sectionTabsLabel}
        hidden={folder || chromeMode === "beta" || vaultApp || vaultDetail}
      />
      <main className="esi-workspace__content" role="main">
        <div className="esi-workspace__canvas">{children}</div>
      </main>
    </WorkspaceFrame>
  );
}
