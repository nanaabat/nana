"use client";

import { FolderRail, type FolderNavGroup } from "@/components/layout/FolderRail";
import { useWorkspaceProducts } from "@/components/layout/WorkspaceProductsContext";

export type ProductFolderId = "chronicle" | "vault" | "portfolio" | "models" | "dood" | "desk";

type ProductFolderRailProps = {
  folder: ProductFolderId;
  userName: string;
  userEmail: string;
  planLabel: string;
  appVersion: string;
  isAdmin?: boolean;
};

/** Same pattern as Dashboard: replace main rail with Back + this product's options only. */
function folderGroups(folder: ProductFolderId, extraDoodModels: boolean): FolderNavGroup[] {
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
    case "models": {
      const items = [
        {
          href: "/echo",
          label: "Echo",
          hint: "Seals, Capture, Land",
          isActive: (p: string) => p === "/echo" || p.startsWith("/echo/"),
        },
      ];
      if (extraDoodModels) {
        items.push(
          {
            href: "/models/orwrd",
            label: "Orwrd",
            hint: "Forward suggest",
            isActive: (p: string) => p === "/models/orwrd",
          },
          {
            href: "/models/mist",
            label: "Mist",
            hint: "Shared canvas",
            isActive: (p: string) => p === "/models/mist",
          },
          {
            href: "/models/inum",
            label: "Inum",
            hint: "Multi-CAD",
            isActive: (p: string) => p === "/models/inum",
          },
        );
      }
      return [{ items }];
    }
    case "dood":
      return [
        {
          items: [
            {
              href: "/dood",
              label: "Install Dood",
              hint: "CAD install",
              isActive: (p) => p === "/dood" || p.startsWith("/dood/"),
            },
          ],
        },
      ];
    case "desk":
      return [
        {
          items: [
            {
              href: "/desk",
              label: "Download Desk",
              hint: "Companion app",
              isActive: (p) => p === "/desk" || p.startsWith("/desk/"),
            },
            {
              href: "/account/desktop",
              label: "Desk settings",
              hint: "Pairing",
              isActive: (p) => p === "/account/desktop",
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
  models: "Models",
  dood: "Dood",
  desk: "Desk",
};

export function ProductFolderRail({
  folder,
  userName,
  userEmail,
  planLabel,
  appVersion,
  isAdmin = false,
}: ProductFolderRailProps) {
  const { extraDoodModels } = useWorkspaceProducts();
  return (
    <FolderRail
      ariaLabel={LABELS[folder]}
      backHref="/workspace"
      backLabel="Back"
      groups={folderGroups(folder, extraDoodModels)}
      userName={userName}
      userEmail={userEmail}
      planLabel={planLabel}
      appVersion={appVersion}
      isAdmin={isAdmin}
    />
  );
}
