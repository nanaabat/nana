import { WorkspaceHeader } from "./WorkspaceHeader";
import { WorkspaceRail } from "./WorkspaceRail";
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
  const nested = chromeMode === "nested";

  return (
    <div className={`esi-workspace esi-workspace--${chromeMode}`}>
      <WorkspaceRail
        userName={userDisplayName}
        userEmail={userEmail}
        planLabel={planLabel}
        appVersion={appVersion}
        isAdmin={isAdmin}
        isBetaEngineer={isBetaEngineer}
      />
      <div className="esi-workspace__main">
        <WorkspaceHeader
          eyebrow={eyebrow}
          title={pageTitle}
          primaryAction={primaryAction}
          secondaryAction={secondaryAction}
          tabs={sectionTabs}
          tabsLabel={sectionTabsLabel}
          hidden={nested}
        />
        <main className="esi-workspace__content" role="main">
          <div className="esi-workspace__canvas">{children}</div>
        </main>
      </div>
    </div>
  );
}
