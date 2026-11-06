"use client";

import { useEffect, useState } from "react";
import { FolderRail, type FolderNavGroup } from "@/components/layout/FolderRail";
import { useWorkspaceProducts } from "@/components/layout/WorkspaceProductsContext";
import { loadProjectsFromStorage } from "@/lib/client/projects-store";
import {
  formatVaultDisplayTitleForListItem,
  vaultDisplayTitleDuplicateKeys,
} from "@/lib/ooo/format-vault-display-title";
import { prefetchProjectChronicle } from "@/lib/media/prefetch-project-chronicle";
import { DOUDS_LOUNGE_PATH, isDoudsLoungePath } from "@/lib/workspace/nav";
import type { ProjectWithMeta } from "@/types/project";
import { DOUD_MODEL_DISPLAY } from "@/lib/doud/model-display";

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
function folderGroups(
  folder: ProductFolderId,
  extraDoodModels: boolean,
  projects: ProjectWithMeta[] = [],
): FolderNavGroup[] {
  switch (folder) {
    case "chronicle": {
      const duplicateKeys = vaultDisplayTitleDuplicateKeys(projects);
      return [
        {
          items: [
            {
              href: "/studio",
              label: "Time machine",
              hint: "Scrub Seals and moments on each vault sheet",
              isActive: (p, search) =>
                (p === "/studio" || p === "/studio/history" || p.startsWith("/studio/history/")) &&
                !new URLSearchParams(search).get("vault"),
            },
          ],
        },
        {
          label: "Vaults",
          compact: true,
          items: projects.map((project) => ({
            href: `/studio?vault=${encodeURIComponent(project.id)}`,
            label: formatVaultDisplayTitleForListItem(project, duplicateKeys),
            count: project.state_count,
            onIntent: () => {
              void prefetchProjectChronicle(project.id);
            },
            isActive: (p, search) =>
              p === "/studio" && new URLSearchParams(search).get("vault") === project.id,
          })),
        },
      ];
    }
    case "vault":
      return [
        {
          items: [
            {
              href: "/projects",
              label: "All vaults",
              hint: "Browse your vaults",
              isActive: (p) => p === "/projects" || p === "/projects/",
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
          label: DOUD_MODEL_DISPLAY.echo,
          hint: "Seals, Capture, Land",
          isActive: (p: string) => p === "/echo" || p.startsWith("/echo/"),
        },
      ];
      if (extraDoodModels) {
        items.push(
          {
            href: "/models/orwrd",
            label: DOUD_MODEL_DISPLAY.orwrd,
            hint: "Forward suggest",
            isActive: (p: string) => p === "/models/orwrd",
          },
          {
            href: "/models/mist",
            label: DOUD_MODEL_DISPLAY.mist,
            hint: "Shared canvas",
            isActive: (p: string) => p === "/models/mist",
          },
          {
            href: "/models/inum",
            label: DOUD_MODEL_DISPLAY.inum,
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
              label: "Install Doud",
              hint: "CAD install",
              isActive: (p) => p === "/dood" || p.startsWith("/dood/"),
            },
            {
              href: "/doudcampus",
              label: "Doud Campus",
              hint: "Hey, doud",
              isActive: (p) =>
                (p === "/doudcampus" || p.startsWith("/doudcampus/")) && !isDoudsLoungePath(p),
            },
            {
              href: DOUDS_LOUNGE_PATH,
              label: "Douds Lounge",
              hint: "Campus chains",
              isActive: (p) => isDoudsLoungePath(p),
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
  dood: "Doud",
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
  const [projects, setProjects] = useState<ProjectWithMeta[]>([]);

  useEffect(() => {
    if (folder !== "chronicle") return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/projects", { cache: "no-store", credentials: "include" });
        if (!res.ok || cancelled) {
          if (!cancelled) setProjects(loadProjectsFromStorage());
          return;
        }
        const list = (await res.json()) as ProjectWithMeta[];
        if (!cancelled && Array.isArray(list)) setProjects(list);
      } catch {
        if (!cancelled) setProjects(loadProjectsFromStorage());
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [folder]);

  return (
    <FolderRail
      ariaLabel={LABELS[folder]}
      backHref="/workspace"
      backLabel="Back"
      groups={folderGroups(folder, extraDoodModels, folder === "chronicle" ? projects : [])}
      userName={userName}
      userEmail={userEmail}
      planLabel={planLabel}
      appVersion={appVersion}
      isAdmin={isAdmin}
    />
  );
}
