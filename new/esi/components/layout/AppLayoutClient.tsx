"use client";

import { usePathname } from "next/navigation";
import { OooSessionProvider } from "@/components/ooo/OooSessionProvider";
import { WorkspaceProductsProvider } from "@/components/layout/WorkspaceProductsContext";
import { AppShell } from "./AppShell";
import {
  WORK_TABS,
  metaForWorkspacePath,
  workTabActive,
} from "@/lib/workspace/nav";

interface AppLayoutClientProps {
  children: React.ReactNode;
  userDisplayName: string;
  userEmail: string;
  planLabel: string;
  appVersion: string;
  isAdmin?: boolean;
  isBetaEngineer?: boolean;
  showBetaHub?: boolean;
  showDood?: boolean;
  extraDoodModels?: boolean;
}

export function AppLayoutClient({
  children,
  userDisplayName,
  userEmail,
  planLabel,
  appVersion,
  isAdmin = false,
  isBetaEngineer = false,
  showBetaHub = false,
  showDood = false,
  extraDoodModels = false,
}: AppLayoutClientProps) {
  const pathname = usePathname() ?? "/studio";
  const meta = metaForWorkspacePath(pathname);

  const sectionTabs =
    meta.chromeMode === "work"
      ? WORK_TABS.map((tab) => ({
          href: tab.href,
          label: tab.label,
          active: workTabActive(pathname, tab.href),
        }))
      : undefined;

  return (
    <WorkspaceProductsProvider value={{ showDood, extraDoodModels }}>
      <OooSessionProvider>
      <AppShell
        eyebrow={meta.eyebrow}
        pageTitle={meta.title}
        primaryAction={meta.primaryAction}
        secondaryAction={meta.secondaryAction}
        userDisplayName={userDisplayName}
        userEmail={userEmail}
        planLabel={planLabel}
        appVersion={appVersion}
        isAdmin={isAdmin}
        isBetaEngineer={isBetaEngineer}
        showBetaHub={showBetaHub}
        chromeMode={meta.chromeMode}
        sectionTabs={sectionTabs}
        sectionTabsLabel="Work"
      >
        {children}
      </AppShell>
    </OooSessionProvider>
    </WorkspaceProductsProvider>
  );
}
