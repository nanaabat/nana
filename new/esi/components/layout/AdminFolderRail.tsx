"use client";

import { useMemo } from "react";
import {
  ADMIN_CONSOLES,
  ADMIN_CONSOLE_CATEGORY_LABELS,
  type AdminConsoleCategory,
} from "@/lib/admin/consoles";
import { FolderRail, type FolderNavGroup } from "@/components/layout/FolderRail";

type AdminFolderRailProps = {
  userName: string;
  userEmail: string;
  planLabel: string;
  appVersion: string;
};

/** Admin OS mini-folder: same interaction model as Dashboard. */
export function AdminFolderRail(props: AdminFolderRailProps) {
  const groups = useMemo((): FolderNavGroup[] => {
    const byCat = new Map<AdminConsoleCategory, typeof ADMIN_CONSOLES>();
    for (const c of ADMIN_CONSOLES) {
      const list = byCat.get(c.category) ?? [];
      list.push(c);
      byCat.set(c.category, list);
    }

    const consoleGroups: FolderNavGroup[] = [...byCat.entries()].map(([category, consoles]) => ({
      label: ADMIN_CONSOLE_CATEGORY_LABELS[category],
      items: consoles.map((c) => ({
        href: c.path,
        label: c.label,
        isActive: (pathname: string) =>
          pathname === c.path || pathname.startsWith(`${c.path}/`) || pathname.startsWith(`${c.path}?`),
      })),
    }));

    return [
      {
        items: [
          {
            href: "/admin",
            label: "Overview",
            isActive: (pathname) => pathname === "/admin" || pathname === "/admin/",
          },
          {
            href: "/admin/application",
            label: "Applications",
            isActive: (pathname) =>
              pathname === "/admin/application" || pathname.startsWith("/admin/application/"),
          },
          {
            href: "/admin/waitlist",
            label: "Pricing waitlist",
            isActive: (pathname) =>
              pathname === "/admin/waitlist" || pathname.startsWith("/admin/waitlist/"),
          },
        ],
      },
      ...consoleGroups,
    ];
  }, []);

  return (
    <FolderRail
      ariaLabel="Admin OS"
      backHref="/workspace"
      backLabel="Back"
      groups={groups}
      userName={props.userName}
      userEmail={props.userEmail}
      planLabel={props.planLabel}
      appVersion={props.appVersion}
      isAdmin
    />
  );
}
