"use client";

import { FolderRail, type FolderNavGroup } from "@/components/layout/FolderRail";

export type ProductFolderId = "chronicle" | "vault" | "portfolio" | "models";

type ProductFolderRailProps = {
  folder: ProductFolderId;
  userName: string;
  userEmail: string;
  planLabel: string;
  appVersion: string;
  isAdmin?: boolean;
  isBetaEngineer?: boolean;
};

const PRODUCT_SWITCHER: FolderNavGroup = {
  items: [
    {
      href: "/studio",
      label: "Chronicle",
      isActive: (p) => p === "/studio" || p.startsWith("/studio/"),
    },
    {
      href: "/projects",
      label: "Vault",
      isActive: (p) => p === "/projects" || p.startsWith("/projects/"),
    },
    {
      href: "/dashboard",
      label: "Portfolio",
      isActive: (p) => p === "/dashboard" || p.startsWith("/dashboard/"),
    },
    {
      href: "/echo",
      label: "Models",
      isActive: (p) =>
        p === "/echo" ||
        p.startsWith("/echo/") ||
        p === "/connect/rhino" ||
        p === "/get-ooo" ||
        p.startsWith("/product/"),
    },
  ],
};

function folderExtras(folder: ProductFolderId): FolderNavGroup[] {
  switch (folder) {
    case "chronicle":
      return [
        {
          label: "Chronicle",
          items: [
            {
              href: "/studio",
              label: "Time machine",
              isActive: (p) => p === "/studio" || p.startsWith("/studio/"),
            },
            { href: "/projects/new", label: "Link vault" },
          ],
        },
      ];
    case "vault":
      return [
        {
          label: "Vault",
          items: [
            {
              href: "/projects",
              label: "All vaults",
              isActive: (p) => p === "/projects" || (p.startsWith("/projects/") && p !== "/projects/new"),
            },
            {
              href: "/projects/new",
              label: "Link vault",
              isActive: (p) => p === "/projects/new",
            },
          ],
        },
      ];
    case "portfolio":
      return [
        {
          label: "Portfolio",
          items: [
            {
              href: "/dashboard",
              label: "Feed",
              isActive: (p) => p === "/dashboard" || p.startsWith("/dashboard/"),
            },
          ],
        },
      ];
    case "models":
      return [
        {
          label: "Models",
          items: [
            {
              href: "/echo",
              label: "Echo",
              isActive: (p) =>
                p === "/echo" ||
                p.startsWith("/echo/") ||
                p === "/connect/rhino" ||
                p === "/get-ooo",
            },
            { href: "/product/orwrd", label: "Orwrd" },
            { href: "/product/inum", label: "Inum" },
            { href: "/product/mist", label: "Mist" },
          ],
        },
        {
          label: "Connect",
          items: [
            {
              href: "/connect/rhino",
              label: "Rhino",
              isActive: (p) => p === "/connect/rhino",
            },
            {
              href: "/get-ooo",
              label: "OOO",
              isActive: (p) => p === "/get-ooo",
            },
          ],
        },
      ];
    default:
      return [];
  }
}

function moreGroup(isAdmin: boolean, isBetaEngineer: boolean): FolderNavGroup | null {
  const items = [
    { href: "/activity", label: "Dashboard" },
    ...(isBetaEngineer ? [{ href: "/beta-lounge", label: "Lounge" }] : []),
    ...(isAdmin ? [{ href: "/admin", label: "Admin" }] : []),
  ];
  if (!items.length) return null;
  return { label: "More", items };
}

const LABELS: Record<ProductFolderId, string> = {
  chronicle: "Chronicle",
  vault: "Vault",
  portfolio: "Portfolio",
  models: "Models",
};

/** Product mini-folders: Chronicle, Vault, Portfolio, Models. */
export function ProductFolderRail({
  folder,
  userName,
  userEmail,
  planLabel,
  appVersion,
  isAdmin = false,
  isBetaEngineer = false,
}: ProductFolderRailProps) {
  const more = moreGroup(isAdmin, isBetaEngineer);
  const groups = [PRODUCT_SWITCHER, ...folderExtras(folder), ...(more ? [more] : [])];

  return (
    <FolderRail
      ariaLabel={LABELS[folder]}
      backHref="/studio"
      backLabel="Back to Chronicle"
      groups={groups}
      userName={userName}
      userEmail={userEmail}
      planLabel={planLabel}
      appVersion={appVersion}
      isAdmin={isAdmin}
    />
  );
}
