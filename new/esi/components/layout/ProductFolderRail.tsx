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

/** Same pattern as Dashboard: replace main rail with Back + this product's options only. */
function folderGroups(folder: ProductFolderId): FolderNavGroup[] {
  switch (folder) {
    case "chronicle":
      return [
        {
          items: [
            {
              href: "/studio",
              label: "Time machine",
              hint: "Scrub vault History (filter by sheet when known)",
              isActive: (p) => p === "/studio",
            },
            {
              href: "/studio/history",
              label: "OOO History",
              hint: "Your vaults and the sheets that synced to OOO",
              isActive: (p) => p === "/studio/history" || p.startsWith("/studio/history/"),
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
              hint: "Browse your vaults",
              isActive: (p) =>
                p === "/projects" || (p.startsWith("/projects/") && p !== "/projects/new"),
            },
            {
              href: "/projects/new",
              label: "New vault",
              hint: "Create a public or private vault",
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
              hint: "Same public moments feed as Explore",
              isActive: (p) => p === "/dashboard" || p.startsWith("/dashboard/"),
            },
            {
              href: "/portfolio/search",
              label: "Search",
              hint: "Chronicle-style process search",
              isActive: (p) => p === "/portfolio/search",
            },
            {
              href: "/portfolio/discover",
              label: "Chronicle",
              hint: "Reels of public vaults with CAD",
              isActive: (p) => p === "/portfolio/discover",
            },
            {
              href: "/portfolio/activity",
              label: "Activity",
              hint: "Likes, saves, and publishes",
              isActive: (p) => p === "/portfolio/activity",
            },
            {
              href: "/portfolio/profile",
              label: "Profile",
              hint: "Your II.I public profile",
              isActive: (p) => p === "/portfolio/profile" || p.startsWith("/portfolio/profile/"),
            },
            {
              href: "/portfolio/post",
              label: "Post",
              hint: "Publish a moment",
              isActive: (p) => p === "/portfolio/post",
            },
            {
              href: "/portfolio/design",
              label: "Design profile",
              hint: "How people see your vaults and posts",
              isActive: (p) => p === "/portfolio/design",
            },
            {
              href: "/explore",
              label: "Open Explore",
              hint: "Full II.I icon rail (seamless switch)",
            },
          ],
        },
      ];
    case "models":
      return [
        {
          items: [
            {
              href: "/models/ooo",
              label: "OOO",
              hint: "All entitled models, then switch in CAD",
              isActive: (p) => p === "/models/ooo" || p === "/get-ooo",
            },
            {
              href: "/echo",
              label: "Echo",
              hint: "History and Land (Pro)",
              isActive: (p) => p === "/echo" || p.startsWith("/echo/"),
            },
            {
              href: "/models/orwrd",
              label: "Orwrd",
              hint: "Forward suggest and explore (Pro)",
              isActive: (p) => p === "/models/orwrd",
            },
            {
              href: "/models/mist",
              label: "Mist",
              hint: "Shared vault canvas (Pro)",
              isActive: (p) => p === "/models/mist",
            },
            {
              href: "/models/inum",
              label: "Inum",
              hint: "Multi-CAD spine (Pro)",
              isActive: (p) => p === "/models/inum",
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
  portfolio: "II.I",
  models: "OOO models",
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
      backLabel="Back"
      groups={folderGroups(folder)}
      userName={userName}
      userEmail={userEmail}
      planLabel={planLabel}
      appVersion={appVersion}
      isAdmin={isAdmin}
    />
  );
}
