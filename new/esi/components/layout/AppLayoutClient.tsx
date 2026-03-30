"use client";

import { usePathname } from "next/navigation";
import { AppShell } from "./AppShell";

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Overview",
  "/projects": "Vaults",
  "/projects/new": "New vault",
  "/activity": "Activity",
  "/billing": "Billing & Plan",
  "/settings": "Settings",
};

function getPageTitle(pathname: string): string {
  if (pathname in PAGE_TITLES) return PAGE_TITLES[pathname];
  if (pathname === "/projects/new") return "New vault";
  if (pathname.startsWith("/projects/")) return "Vault";
  return "Overview";
}

interface AppLayoutClientProps {
  children: React.ReactNode;
  userDisplayName: string;
  userEmail: string;
  planLabel: string;
}

export function AppLayoutClient({
  children,
  userDisplayName,
  userEmail,
  planLabel,
}: AppLayoutClientProps) {
  const pathname = usePathname();

  return (
    <AppShell
      pageTitle={getPageTitle(pathname ?? "/dashboard")}
      userDisplayName={userDisplayName}
      userEmail={userEmail}
      planLabel={planLabel}
      topBarActionLabel="⌘K Create commit"
      onTopBarAction={() => {}}
    >
      {children}
    </AppShell>
  );
}
