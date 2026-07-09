"use client";

import { usePathname } from "next/navigation";
import { OooSessionProvider } from "@/components/ooo/OooSessionProvider";
import { AppShell } from "./AppShell";

type PageMeta = {
  eyebrow?: string;
  title: string;
  primaryAction?: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
};

const PAGE_META: Record<string, PageMeta> = {
  "/studio": {
    eyebrow: "Private · Time machine",
    title: "Chronicle",
    primaryAction: { label: "Link vault", href: "/projects/new" },
    secondaryAction: { label: "Echo", href: "/echo" },
  },
  "/dashboard": {
    eyebrow: "Public",
    title: "Portfolio",
    secondaryAction: { label: "Echo", href: "/echo" },
  },
  "/echo": {
    eyebrow: "Beta · Memory",
    title: "Echo",
    primaryAction: { label: "Open Time Machine", href: "/studio" },
    secondaryAction: { label: "Portfolio", href: "/dashboard" },
  },
  "/projects": {
    eyebrow: "Vaults",
    title: "All vaults",
    primaryAction: { label: "Link vault", href: "/projects/new" },
  },
  "/projects/new": {
    eyebrow: "Vaults",
    title: "Link new vault",
  },
  "/activity": {
    eyebrow: "Rhythm",
    title: "Esi pulse",
  },
  "/billing": {
    eyebrow: "Account · Time machine",
    title: "Billing & plan",
  },
  "/settings": {
    eyebrow: "Account",
    title: "Settings",
  },
  "/beta-lounge": {
    eyebrow: "Beta engineers",
    title: "Beta Lounge",
  },
  "/team-chat": {
    eyebrow: "Team · Internal",
    title: "Team chat",
  },
  "/admin": {
    eyebrow: "Team · Internal",
    title: "Admin",
  },
  "/connect/rhino": {
    eyebrow: "Echo",
    title: "Set up Echo",
    primaryAction: { label: "Open Time Machine", href: "/studio" },
    secondaryAction: { label: "Portfolio", href: "/dashboard" },
  },
  "/get-ooo": {
    eyebrow: "Echo",
    title: "Echo",
    primaryAction: { label: "Open Time Machine", href: "/studio" },
    secondaryAction: { label: "Dashboard", href: "/dashboard?echo=setup" },
  },
};

function metaForPath(pathname: string): PageMeta {
  if (pathname in PAGE_META) return PAGE_META[pathname];
  if (pathname.startsWith("/projects/")) {
    return { eyebrow: "Vault", title: "Timeline" };
  }
  return { title: "Esi" };
}

interface AppLayoutClientProps {
  children: React.ReactNode;
  userDisplayName: string;
  userEmail: string;
  planLabel: string;
  isAdmin?: boolean;
  isBetaEngineer?: boolean;
}

export function AppLayoutClient({
  children,
  userDisplayName,
  userEmail,
  planLabel,
  isAdmin = false,
  isBetaEngineer = false,
}: AppLayoutClientProps) {
  const pathname = usePathname() ?? "/studio";
  const meta = metaForPath(pathname);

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
        isAdmin={isAdmin}
        isBetaEngineer={isBetaEngineer}
      >
        {children}
      </AppShell>
    </OooSessionProvider>
  );
}
