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
};

/** Dashboard-style folder: Back to workspace + only this product's options. */
function folderGroups(folder: ProductFolderId): FolderNavGroup[] {
  switch (folder) {
    case "chronicle":
      return [
        {
          items: [
            {
              href: "/studio",
              label: "Time machine",
              isActive: (p) => p === "/studio" || p.startsWith("/studio/"),
            },
            {
              href: "/projects/new",
              label: "Link vault",
              isActive: (p) => p === "/projects/new",
            },
          ],
        },
      ];
    case "vault":
      return [
        {
          items: [
            {
              href: "/projects",
              label: "All vaults",
              isActive: (p) =>
                p === "/projects" || (p.startsWith("/projects/") && p !== "/projects/new"),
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
          items: [
            {
              href: "/echo",
              label: "Echo",
              isActive: (p) => p === "/echo" || p.startsWith("/echo/"),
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

const LABELS: Record<ProductFolderId, string> = {
  chronicle: "Chronicle",
  vault: "Vault",
  portfolio: "Portfolio",
  models: "Models",
};

export function ProductFolderRail({
  folder,
  userName,
  userEmail,
  planLabel,
  appVersion,
  isAdmin = false,
}: ProductFolderRailProps) {
  return (
    <FolderRail
      ariaLabel={LABELS[folder]}
      backHref="/workspace"
      backLabel="Back to workspace"
      groups={folderGroups(folder)}
      userName={userName}
      userEmail={userEmail}
      planLabel={planLabel}
      appVersion={appVersion}
      isAdmin={isAdmin}
    />
  );
}
