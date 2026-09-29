"use client";

import { usePathname } from "next/navigation";
import { OooSessionProvider } from "@/components/ooo/OooSessionProvider";
import { WorkspaceProductsProvider } from "@/components/layout/WorkspaceProductsContext";
import { isVaultProductHost } from "@/lib/config/public-hosts";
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
  showDoudCampus?: boolean;
  extraDoudModels?: boolean;
  vaultApp?: boolean;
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
  showDoud = false,
  showDoudCampus = false,
  extraDoudModels = false,
  vaultApp = false,
}: AppLayoutClientProps) {
  const pathname = usePathname() ?? "/studio";
  const hostVault =
    vaultApp ||
    (typeof window !== "undefined" && isVaultProductHost(window.location.hostname));
  // Rewrite of vault.tryesi.com / → /projects leaves client pathname as "/".
  const metaPath =
    hostVault && (pathname === "/" || pathname === "")
      ? "/projects"
      : pathname;
  const meta = metaForWorkspacePath(metaPath);

  const sectionTabs =
    meta.chromeMode === "work"
      ? WORK_TABS.map((tab) => ({
          href: tab.href,
          label: tab.label,
          active: workTabActive(pathname, tab.href),
        }))
      : undefined;

  return (
    <WorkspaceProductsProvider value={{ showDood, showDoudCampus, extraDoodModels }}>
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
        vaultApp={hostVault}
        vaultDetail={Boolean(meta.vaultDetail)}
      >
        {children}
      </AppShell>
    </OooSessionProvider>
    </WorkspaceProductsProvider>
  );
}
