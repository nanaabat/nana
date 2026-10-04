"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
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

type SheetRow = { sheet_key?: string; main_tip_at?: string | null };

/** Filename of the sheet, not the auto work-vault title. */
export function sheetRailLabel(sheetKey: string): string {
  const base = sheetKey.trim().replace(/\\/g, "/").split("/").filter(Boolean).pop() || "";
  if (!base || base.toLowerCase().startsWith("unsaved:")) return "Unsaved sheet";
  return base;
}

/** URL sheet wins. One sheet uses that file. Several sheets use the latest tip. */
export function pickSheetRailKey(sheets: SheetRow[], query: string): string | null {
  const q = query.trim();
  if (q) return q;
  const rows = sheets.filter((s) => String(s.sheet_key || "").trim());
  if (rows.length === 0) return null;
  if (rows.length === 1) return String(rows[0].sheet_key).trim();
  const ranked = [...rows].sort((a, b) =>
    String(b.main_tip_at || "").localeCompare(String(a.main_tip_at || "")),
  );
  return String(ranked[0]?.sheet_key || "").trim() || null;
}

/**
 * Vault folder rail: same Dashboard rhyme (Back, named pages, profile dock).
 * On a vault desk the sheet name heads Moments and Seals.
 */
export function VaultFolderRail({
  userName,
  userEmail,
  planLabel,
  appVersion,
  isAdmin = false,
}: VaultFolderRailProps) {
  const pathname = usePathname() ?? "/";
  const searchParams = useSearchParams();
  const sheetQuery = searchParams?.get("sheet")?.trim() || "";
  const vaultId = vaultDetailIdFromPath(pathname);
  const [vaultTitle, setVaultTitle] = useState<string | null>(null);
  const [sheets, setSheets] = useState<SheetRow[]>([]);
  const [sheetsReady, setSheetsReady] = useState(false);

  useEffect(() => {
    if (!vaultId) {
      setVaultTitle(null);
      setSheets([]);
      setSheetsReady(false);
      return;
    }
    let cancelled = false;
    setSheetsReady(false);
    void (async () => {
      try {
        const [projectRes, sheetsRes] = await Promise.all([
          fetch(`/api/projects/${encodeURIComponent(vaultId)}`, { cache: "no-store" }),
          fetch(`/api/projects/${encodeURIComponent(vaultId)}/sheets`, { cache: "no-store" }),
        ]);
        if (cancelled) return;
        if (projectRes.ok) {
          const data = (await projectRes.json()) as { title?: string };
          setVaultTitle(String(data.title || "").trim() || "Vault");
        } else {
          setVaultTitle("Vault");
        }
        if (sheetsRes.ok) {
          const data = (await sheetsRes.json()) as { sheets?: SheetRow[] };
          setSheets(Array.isArray(data.sheets) ? data.sheets : []);
        } else {
          setSheets([]);
        }
      } catch {
        if (!cancelled) {
          setVaultTitle((cur) => cur || "Vault");
          setSheets([]);
        }
      } finally {
        if (!cancelled) setSheetsReady(true);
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
    const sheetQs = sheetQuery ? `&sheet=${encodeURIComponent(sheetQuery)}` : "";
    const momentsHref = `${base}?tab=chronicle&view=moments${sheetQs}`;
    const sealsHref = `${base}?tab=chronicle&view=seals${sheetQs}`;
    const sheetKey = pickSheetRailKey(sheets, sheetQuery);
    const heading = sheetKey
      ? sheetRailLabel(sheetKey)
      : sheetsReady
        ? vaultTitle || "Vault"
        : null;
    groups.push({
      label: heading || undefined,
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
