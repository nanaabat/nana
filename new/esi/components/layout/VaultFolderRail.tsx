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

type RailSheet = { sheet_key: string };

function sheetFileName(sheetKey: string): string {
  return sheetKey.split(/[/\\]/).pop() || sheetKey;
}

function sheetRailLabel(sheetKey: string, keys: string[]): string {
  const file = sheetFileName(sheetKey);
  const bare = file.replace(/\.[^.]+$/, "").trim() || file;
  const sameBare = keys.filter((key) => {
    const other = sheetFileName(key);
    return (other.replace(/\.[^.]+$/, "").trim() || other) === bare;
  });
  return sameBare.length > 1 ? file : bare;
}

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
  const [sheets, setSheets] = useState<RailSheet[]>([]);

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

  useEffect(() => {
    if (!vaultId) {
      setSheets([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/projects/${encodeURIComponent(vaultId)}/sheets`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { sheets?: { sheet_key?: string }[] };
        const next = (Array.isArray(data.sheets) ? data.sheets : [])
          .map((row) => String(row.sheet_key || "").trim())
          .filter(Boolean)
          .map((sheet_key) => ({ sheet_key }));
        if (!cancelled) setSheets(next);
      } catch {
        if (!cancelled) setSheets([]);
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
    const keys = sheets.map((sheet) => sheet.sheet_key);
    groups.push({
      label: vaultTitle || "Vault",
      items: sheets.map((sheet) => {
        const href = `${base}?tab=chronicle&view=moments&sheet=${encodeURIComponent(sheet.sheet_key)}`;
        return {
          href,
          label: sheetRailLabel(sheet.sheet_key, keys),
          isActive: (p: string, s?: string) => {
            if (vaultDetailIdFromPath(p) !== vaultId) return false;
            const q = new URLSearchParams(s || "");
            const tab = (q.get("tab") || "chronicle").toLowerCase();
            if (tab !== "chronicle") return false;
            const current = q.get("sheet") || "";
            if (current) return current === sheet.sheet_key;
            return keys.length === 1;
          },
        };
      }),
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
