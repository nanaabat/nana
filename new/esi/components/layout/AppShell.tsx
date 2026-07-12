import { WorkspaceHeader } from "./WorkspaceHeader";
import { WorkspaceRail } from "./WorkspaceRail";
import { DashboardRail } from "./DashboardRail";
import { AdminFolderRail } from "./AdminFolderRail";
import { LoungeFolderRail } from "./LoungeFolderRail";
import { ProductFolderRail, type ProductFolderId } from "./ProductFolderRail";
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
}

const PRODUCT_MODES: Partial<Record<WorkspaceChromeMode, ProductFolderId>> = {
  chronicle: "chronicle",
  vault: "vault",
  portfolio: "portfolio",
  models: "models",
};

function isFolderChrome(mode: WorkspaceChromeMode): boolean {
  return (
    mode === "dashboard" ||
    mode === "admin" ||
    mode === "lounge" ||
    mode === "nested" ||
    mode === "chronicle" ||
    mode === "vault" ||
    mode === "portfolio" ||
    mode === "models"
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
  chromeMode = "standard",
  sectionTabs,
  sectionTabsLabel,
}: AppShellProps) {
  const folder = isFolderChrome(chromeMode);
  const productFolder = PRODUCT_MODES[chromeMode];

  let rail: React.ReactNode;
  if (productFolder) {
    rail = (
      <ProductFolderRail
        folder={productFolder}
        userName={userDisplayName}
        userEmail={userEmail}
        planLabel={planLabel}
        appVersion={appVersion}
        isAdmin={isAdmin}
        isBetaEngineer={isBetaEngineer}
      />
    );
  } else if (chromeMode === "dashboard") {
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
  } else {
    rail = (
      <WorkspaceRail
        userName={userDisplayName}
        userEmail={userEmail}
        planLabel={planLabel}
        appVersion={appVersion}
        isAdmin={isAdmin}
        isBetaEngineer={isBetaEngineer}
      />
    );
  }

  return (
    <div className={`esi-workspace esi-workspace--${chromeMode}`}>
      {rail}
      <div className="esi-workspace__main">
        <WorkspaceHeader
          eyebrow={eyebrow}
          title={pageTitle}
          primaryAction={primaryAction}
          secondaryAction={secondaryAction}
          tabs={sectionTabs}
          tabsLabel={sectionTabsLabel}
          hidden={folder}
        />
        <main className="esi-workspace__content" role="main">
          <div className="esi-workspace__canvas">{children}</div>
        </main>
      </div>
    </div>
  );
}
