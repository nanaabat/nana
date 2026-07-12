"use client";

import { usePathname } from "next/navigation";
import { OooSessionProvider } from "@/components/ooo/OooSessionProvider";
import { AppShell } from "./AppShell";
import {
  ACCOUNT_TABS,
  WORK_TABS,
  accountTabActive,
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
}

export function AppLayoutClient({
  children,
  userDisplayName,
  userEmail,
  planLabel,
  appVersion,
  isAdmin = false,
  isBetaEngineer = false,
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
      : meta.chromeMode === "account"
        ? ACCOUNT_TABS.map((tab) => ({
            href: tab.href,
            label: tab.label,
            active: accountTabActive(pathname, tab.href),
          }))
        : undefined;

  return (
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
        chromeMode={meta.chromeMode}
        sectionTabs={sectionTabs}
        sectionTabsLabel={meta.chromeMode === "account" ? "Account" : "Work"}
      >
        {children}
      </AppShell>
    </OooSessionProvider>
  );
}
