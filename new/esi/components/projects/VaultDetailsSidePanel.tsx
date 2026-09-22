"use client";

import Link from "next/link";
import { VaultHubIcon } from "@/components/projects/VaultHubIcon";
import { vaultHubTabLabel, type VaultHubTab } from "@/lib/projects/vault-hub";
import { ESI_DESK_DOWNLOAD_HREF } from "@/lib/nav/site-nav";

export type VaultOpenTab = {
  id: string;
  label: string;
  kind: "chronicle" | VaultHubTab;
  chronicleView?: "moments" | "seals";
};

export type VaultSideOhItem = {
  id: string;
  title: string;
  number: string;
};

type Props = {
  ownerSlug: string | null | undefined;
  vaultTitle: string;
  activeTab: VaultHubTab;
  chronicleView: "moments" | "seals";
  openTabs: VaultOpenTab[];
  toolTabs: VaultHubTab[];
  ohItems: VaultSideOhItem[];
  activeOhId?: string | null;
  openPinups: number;
  peopleCount: number;
  onSelectTab: (tab: VaultOpenTab) => void;
  onGoTab: (tab: VaultHubTab) => void;
  onGoChronicle: (view: "moments" | "seals") => void;
  onOpenOh: (id: string) => void;
};

/**
 * Cursor right column: Open tabs + On owner/vault (OH, Crit, Pinup…).
 * Clicking OH/Crit/Pinup opens the center stage to that surface (Image 5 → 6).
 */
export function VaultDetailsSidePanel({
  ownerSlug,
  vaultTitle,
  activeTab,
  chronicleView,
  openTabs,
  toolTabs,
  ohItems,
  activeOhId,
  openPinups,
  peopleCount,
  onSelectTab,
  onGoTab,
  onGoChronicle,
  onOpenOh,
}: Props) {
  const onLabel = `On ${ownerSlug || "you"}/${vaultTitle}`.trim();
  const showTools = toolTabs.filter((t) => t !== "office_hours");

  return (
    <aside className="esi-vault-side" aria-label="Vault context">
      <div className="esi-vault-side__head">
        <span className="esi-vault-side__ide">Vault</span>
      </div>

      <p className="esi-vault-side__section">Open tabs</p>
      <ul className="esi-vault-side__tabs">
        {openTabs.map((t) => {
          const active = t.id.startsWith("oh:")
            ? activeTab === "office_hours" && activeOhId === t.id.slice(3)
            : t.kind === "chronicle"
              ? activeTab === "chronicle" && chronicleView === (t.chronicleView || "moments")
              : activeTab === t.kind;
          return (
            <li key={t.id}>
              <button
                type="button"
                className={`esi-vault-side__row${active ? " is-active" : ""}`}
                onClick={() => onSelectTab(t)}
              >
                <span className="esi-vault-side__ico" aria-hidden>
                  {t.kind === "chronicle" ? (
                    <VaultHubIcon name="chronicle" />
                  ) : (
                    <VaultHubIcon name={t.kind} />
                  )}
                </span>
                <span className="esi-vault-side__label">{t.label}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <p className="esi-vault-side__section" title={onLabel}>
        {onLabel.length > 32 ? `${onLabel.slice(0, 30)}…` : onLabel}
      </p>

      <nav className="esi-vault-side__nav" aria-label="Vault work">
        <button
          type="button"
          className={`esi-vault-side__row${
            activeTab === "chronicle" && chronicleView === "moments" ? " is-active" : ""
          }`}
          onClick={() => onGoChronicle("moments")}
        >
          <span className="esi-vault-side__ico" aria-hidden>
            <VaultHubIcon name="chronicle" />
          </span>
          <span className="esi-vault-side__label">Changes</span>
        </button>

        {ohItems.length > 0
          ? ohItems.map((oh) => (
              <button
                key={oh.id}
                type="button"
                className={`esi-vault-side__row${
                  activeTab === "office_hours" && activeOhId === oh.id ? " is-active" : ""
                }`}
                onClick={() => onOpenOh(oh.id)}
                title={oh.title}
              >
                <span className="esi-vault-side__ico esi-vault-side__ico--accent" aria-hidden>
                  <VaultHubIcon name="office_hours" />
                </span>
                <span className="esi-vault-side__label">
                  OH #{oh.number}: {oh.title}
                </span>
              </button>
            ))
          : toolTabs.includes("office_hours") ? (
              <button
                type="button"
                className={`esi-vault-side__row${
                  activeTab === "office_hours" ? " is-active" : ""
                }`}
                onClick={() => onGoTab("office_hours")}
              >
                <span className="esi-vault-side__ico esi-vault-side__ico--accent" aria-hidden>
                  <VaultHubIcon name="office_hours" />
                </span>
                <span className="esi-vault-side__label">
                  {openPinups > 0 ? `Office Hours · ${openPinups}` : "Office Hours"}
                </span>
              </button>
            ) : null}

        {showTools.map((t) => {
          const badge = t === "people" && peopleCount > 0 ? peopleCount : null;
          const label =
            t === "crit" ? "Crits" : t === "pinups" ? "PinUps" : vaultHubTabLabel(t);
          return (
            <button
              key={t}
              type="button"
              className={`esi-vault-side__row${activeTab === t ? " is-active" : ""}`}
              onClick={() => onGoTab(t)}
            >
              <span
                className={`esi-vault-side__ico${
                  t === "crit" || t === "pinups" ? " esi-vault-side__ico--accent" : ""
                }`}
                aria-hidden
              >
                <VaultHubIcon name={t} />
              </span>
              <span className="esi-vault-side__label">{label}</span>
              {badge != null ? <span className="esi-vault-side__meta">{badge}</span> : null}
            </button>
          );
        })}

        <a className="esi-vault-side__row" href={ESI_DESK_DOWNLOAD_HREF}>
          <span className="esi-vault-side__ico" aria-hidden>
            <VaultHubIcon name="settings" />
          </span>
          <span className="esi-vault-side__label">Desktop</span>
        </a>

        <Link href="/studio" className="esi-vault-side__row">
          <span className="esi-vault-side__ico" aria-hidden>
            <VaultHubIcon name="chronicle" />
          </span>
          <span className="esi-vault-side__label">Browser</span>
        </Link>

        <button
          type="button"
          className={`esi-vault-side__row${activeTab === "line" ? " is-active" : ""}`}
          onClick={() => onGoTab("line")}
        >
          <span className="esi-vault-side__glyph" aria-hidden>
            &gt;_
          </span>
          <span className="esi-vault-side__label">Terminal</span>
        </button>

        <button
          type="button"
          className={`esi-vault-side__row${activeTab === "sheets" ? " is-active" : ""}`}
          onClick={() => onGoTab("sheets")}
        >
          <span className="esi-vault-side__ico" aria-hidden>
            <VaultHubIcon name="sheets" />
          </span>
          <span className="esi-vault-side__label">Files</span>
        </button>
      </nav>
    </aside>
  );
}
