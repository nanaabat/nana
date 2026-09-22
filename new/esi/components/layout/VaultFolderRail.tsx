"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { FolderRail, type FolderNavGroup } from "@/components/layout/FolderRail";
import {
  isAllVaultsNavActive,
  isNewVaultNavActive,
  vaultDetailIdFromPath,
} from "@/lib/workspace/nav";

type VaultFolderRailProps = {
  userName: string;
  userEmail: string;
  planLabel: string;
  appVersion: string;
  isAdmin?: boolean;
};

/**
 * Vault folder rail: same Dashboard rhyme (Back, named pages, profile dock).
 * On a vault desk the project name is the active item, not a content crumb.
 */
export function VaultFolderRail({
  userName,
  userEmail,
  planLabel,
  appVersion,
  isAdmin = false,
}: VaultFolderRailProps) {
  const pathname = usePathname() ?? "/";
  const vaultId = vaultDetailIdFromPath(pathname);
  const [vaultTitle, setVaultTitle] = useState<string | null>(null);

  useEffect(() => {
    if (!vaultId) {
      setVaultTitle(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/projects/${encodeURIComponent(vaultId)}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { title?: string };
        const title = String(data.title || "").trim();
        if (!cancelled) setVaultTitle(title || "Vault");
      } catch {
        if (!cancelled) setVaultTitle("Vault");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [vaultId]);

  const groups: FolderNavGroup[] = [
    {
      items: [
        {
          href: "/projects",
          label: "All vaults",
          hint: "Browse your vaults",
          isActive: (p) => isAllVaultsNavActive(p),
        },
        {
          href: "/projects/new",
          label: "New vault",
          hint: "Create a public or private vault",
          isActive: (p) => isNewVaultNavActive(p),
        },
      ],
    },
  ];

  if (vaultId) {
    const base = `/projects/${encodeURIComponent(vaultId)}`;
    const momentsHref = `${base}?tab=chronicle&view=moments`;
    const sealsHref = `${base}?tab=chronicle&view=seals`;
    groups.push({
      label: vaultTitle || "Vault",
      items: [
        {
          href: momentsHref,
          label: "Moments",
          hint: "Open Moments in the editor",
          isActive: (p, s) => {
            if (vaultDetailIdFromPath(p) !== vaultId) return false;
            const q = new URLSearchParams(s || "");
            const view = (q.get("view") || "moments").toLowerCase();
            const tab = (q.get("tab") || "chronicle").toLowerCase();
            return tab === "chronicle" && view !== "seals";
          },
        },
        {
          href: sealsHref,
          label: "Seals",
          hint: "Open Seals in the editor",
          isActive: (p, s) => {
            if (vaultDetailIdFromPath(p) !== vaultId) return false;
            const q = new URLSearchParams(s || "");
            const view = (q.get("view") || "").toLowerCase();
            const tab = (q.get("tab") || "chronicle").toLowerCase();
            return tab === "chronicle" && view === "seals";
          },
        },
      ],
    });
  }

  return (
    <FolderRail
      ariaLabel="Vault"
      backHref="/workspace"
      backLabel="Back"
      groups={groups}
      userName={userName}
      userEmail={userEmail}
      planLabel={planLabel}
      appVersion={appVersion}
      isAdmin={isAdmin}
    />
  );
}
