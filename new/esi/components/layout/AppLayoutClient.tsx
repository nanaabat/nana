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
    secondaryAction: { label: "Get OOO", href: "/get-ooo" },
  },
  "/dashboard": {
    eyebrow: "Public · Portfolio",
    title: "Your feed",
    primaryAction: { label: "Post moment", href: "/dashboard" },
    secondaryAction: { label: "Visitor page", href: "/settings" },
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
    eyebrow: "Account",
    title: "Billing & plan",
  },
  "/settings": {
    eyebrow: "Account",
    title: "Settings",
  },
  "/connect/rhino": {
    eyebrow: "Rhino",
    title: "Connect OOO for Rhino",
    primaryAction: { label: "Open studio", href: "/studio" },
    secondaryAction: { label: "Get OOO", href: "/get-ooo" },
  },
  "/get-ooo": {
    eyebrow: "Download",
    title: "Get OOO",
    primaryAction: { label: "Open studio", href: "/studio" },
    secondaryAction: { label: "Billing", href: "/billing" },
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
}

export function AppLayoutClient({
  children,
  userDisplayName,
  userEmail,
  planLabel,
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
      >
        {children}
      </AppShell>
    </OooSessionProvider>
  );
}
