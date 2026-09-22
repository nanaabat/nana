"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { VaultHubIcon } from "@/components/projects/VaultHubIcon";
import {
  vaultHubTabLabel,
  type VaultHubTab,
} from "@/lib/projects/vault-hub";
import { ESI_DESK_DOWNLOAD_HREF } from "@/lib/nav/site-nav";

export type VaultRailSheet = {
  sheet_key: string;
  open_pinups?: number;
};

export type VaultRailVault = {
  id: string;
  title: string;
  href: string;
};

type Props = {
  currentVaultId: string;
  currentVaultTitle: string;
  sheets: VaultRailSheet[];
  activeSheet: string | null;
  onSelectSheet: (sheetKey: string) => void;
  activeTab: VaultHubTab;
  chronicleView: "moments" | "seals";
  toolTabs: VaultHubTab[];
  openPinups: number;
  peopleCount: number;
  onGoTab: (tab: VaultHubTab) => void;
  onGoChronicle: (view: "moments" | "seals") => void;
  onOpenLookingDiff?: () => void;
};

/**
 * Soft Cursor-style left rail: vaults → sheets under this vault → work tools.
 * Stay navigable across vaults while inside one vault.
 */
export function VaultDetailsRail({
  currentVaultId,
  currentVaultTitle,
  sheets,
  activeSheet,
  onSelectSheet,
  activeTab,
  chronicleView,
  toolTabs,
  openPinups,
  peopleCount,
  onGoTab,
  onGoChronicle,
  onOpenLookingDiff,
}: Props) {
  const [vaults, setVaults] = useState<VaultRailVault[]>([]);
  const [vaultsOpen, setVaultsOpen] = useState(true);
  const [sheetsOpen, setSheetsOpen] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/projects", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json().catch(() => null)) as
          | Array<{ id?: string; title?: string; slug?: string; owner_slug?: string }>
          | { error?: string }
          | null;
        if (!Array.isArray(json) || cancelled) return;
        const rows: VaultRailVault[] = json
          .filter((p) => p && typeof p.id === "string")
          .slice(0, 40)
          .map((p) => ({
            id: String(p.id),
            title: String(p.title || "Vault").trim() || "Vault",
            href: `/projects/${encodeURIComponent(String(p.id))}`,
          }));
        setVaults(rows);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentVaultId]);

  const list = vaults.length
    ? vaults
    : [{ id: currentVaultId, title: currentVaultTitle, href: `/projects/${currentVaultId}` }];

  return (
    <aside className="esi-vault-rail" aria-label="Vaults and sheets">
      <div className="esi-vault-rail__head">
        <p className="esi-vault-rail__context">Vaults</p>
        <button
          type="button"
          className="esi-vault-rail__fold"
          aria-expanded={vaultsOpen}
          onClick={() => setVaultsOpen((v) => !v)}
        >
          {vaultsOpen ? "▾" : "▸"}
        </button>
      </div>

      {vaultsOpen ? (
        <ul className="esi-vault-rail__list">
          {list.map((v) => {
            const active = v.id === currentVaultId;
            return (
              <li key={v.id}>
                <Link
                  href={v.href}
                  className={`esi-vault-rail__item${active ? " is-active" : ""}`}
                  title={v.title}
                >
                  <span className="esi-vault-rail__item-label">{v.title}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="esi-vault-rail__head">
        <p className="esi-vault-rail__context">Sheets</p>
        <button
          type="button"
          className="esi-vault-rail__fold"
          aria-expanded={sheetsOpen}
          onClick={() => setSheetsOpen((v) => !v)}
        >
          {sheetsOpen ? "▾" : "▸"}
        </button>
      </div>

      {sheetsOpen ? (
        <ul className="esi-vault-rail__list">
          {sheets.length === 0 ? (
            <li>
              <span className="esi-vault-rail__empty">No sheets yet</span>
            </li>
          ) : (
            sheets.map((s) => {
              const active = s.sheet_key === activeSheet;
              return (
                <li key={s.sheet_key}>
                  <button
                    type="button"
                    className={`esi-vault-rail__item${active ? " is-active" : ""}`}
                    onClick={() => {
                      onSelectSheet(s.sheet_key);
                      onGoTab("sheets");
                    }}
                    title={s.sheet_key}
                  >
                    <span className="esi-vault-rail__item-label">{s.sheet_key}</span>
                    {s.open_pinups && s.open_pinups > 0 ? (
                      <span className="esi-vault-rail__meta">{s.open_pinups}</span>
                    ) : null}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      ) : null}

      <p className="esi-vault-rail__section">Explore</p>
      <nav className="esi-vault-rail__tools" aria-label="Chronicle">
        <button
          type="button"
          className={`esi-vault-rail__tool${
            activeTab === "chronicle" && chronicleView === "moments" ? " is-active" : ""
          }`}
          onClick={() => onGoChronicle("moments")}
        >
          <VaultHubIcon name="chronicle" />
          <span>Moments</span>
        </button>
        <button
          type="button"
          className={`esi-vault-rail__tool${
            activeTab === "chronicle" && chronicleView === "seals" ? " is-active" : ""
          }`}
          onClick={() => onGoChronicle("seals")}
        >
          <VaultHubIcon name="chronicle" />
          <span>Seals</span>
        </button>
        <button
          type="button"
          className="esi-vault-rail__tool"
          onClick={() => {
            onGoChronicle("moments");
            onOpenLookingDiff?.();
          }}
        >
          <VaultHubIcon name="sheets" />
          <span>Changes</span>
        </button>
        <button
          type="button"
          className={`esi-vault-rail__tool${activeTab === "sheets" ? " is-active" : ""}`}
          onClick={() => onGoTab("sheets")}
        >
          <VaultHubIcon name="sheets" />
          <span>Files</span>
        </button>
      </nav>

      <p className="esi-vault-rail__section">Work</p>
      <nav className="esi-vault-rail__tools" aria-label="Vault work">
        {toolTabs.map((t) => {
          const badge =
            t === "office_hours" && openPinups > 0
              ? openPinups
              : t === "people" && peopleCount > 0
                ? peopleCount
                : null;
          const label =
            t === "office_hours"
              ? openPinups > 0
                ? `OH · ${openPinups}`
                : "OH"
              : t === "line"
                ? "Line · Terminal"
                : vaultHubTabLabel(t);
          return (
            <button
              key={t}
              type="button"
              className={`esi-vault-rail__tool${activeTab === t ? " is-active" : ""}`}
              onClick={() => onGoTab(t)}
            >
              {t === "line" ? (
                <span className="esi-vault-rail__glyph" aria-hidden>
                  &gt;_
                </span>
              ) : (
                <VaultHubIcon name={t} />
              )}
              <span>{label}</span>
              {badge != null ? <span className="esi-vault-rail__meta">{badge}</span> : null}
            </button>
          );
        })}
        <a className="esi-vault-rail__tool" href={ESI_DESK_DOWNLOAD_HREF}>
          <VaultHubIcon name="settings" />
          <span>Desktop</span>
        </a>
      </nav>
    </aside>
  );
}
