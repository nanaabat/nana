"use client";

import { VaultHubIcon } from "@/components/projects/VaultHubIcon";
import type { VaultHubTab } from "@/lib/projects/vault-hub";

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
  chronicleView: "moments" | "seals";
  openTabs: VaultOpenTab[];
  toolTabs: VaultHubTab[];
  ohItems: VaultSideOhItem[];
  openPinups: number;
  screen: string | null;
  onSelectFile: (tab: VaultOpenTab) => void;
  onOpenScreen: (id: string) => void;
};

function GlobeIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.2" />
      <path
        d="M2.5 8h11M8 2.5c1.8 1.6 2.7 3.4 2.7 5.5S9.8 12 8 13.5C6.2 12 5.3 10.2 5.3 8S6.2 4.1 8 2.5z"
        stroke="currentColor"
        strokeWidth="1.2"
      />
    </svg>
  );
}

function BranchIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="4.5" cy="3.5" r="1.6" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="4.5" cy="12.5" r="1.6" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="11.5" cy="8" r="1.6" stroke="currentColor" strokeWidth="1.2" />
      <path d="M4.5 5.1v5.8M4.5 8h5.4" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

/**
 * Cursor Open Tabs list (right column when no side page is open).
 * File rows switch the center editor. Panel rows open the side page.
 */
export function VaultDetailsSidePanel({
  ownerSlug,
  vaultTitle,
  chronicleView,
  openTabs,
  toolTabs,
  ohItems,
  openPinups,
  screen,
  onSelectFile,
  onOpenScreen,
}: Props) {
  const onLabel = `On ${ownerSlug || "you"}/${vaultTitle}`.trim();
  const files = openTabs.filter((t) => t.kind === "chronicle");
  const showChecks = toolTabs.includes("checks");
  const showPinups = toolTabs.includes("pinups");
  const showHours = toolTabs.includes("office_hours");
  const hoursActive =
    screen === "office_hours" || Boolean(screen?.startsWith("oh:"));

  return (
    <aside className="esi-vault-side" aria-label="Open Tabs">
      <p className="esi-vault-side__section">Open Tabs</p>
      <ul className="esi-vault-side__tabs">
        {files.map((t) => {
          const active = !screen && chronicleView === (t.chronicleView || "moments");
          return (
            <li key={t.id}>
              <button
                type="button"
                className={`esi-vault-side__row${active ? " is-active" : ""}`}
                onClick={() => onSelectFile(t)}
              >
                <span className="esi-vault-side__ico" aria-hidden>
                  <GlobeIcon />
                </span>
                <span className="esi-vault-side__label">{t.label}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <p className="esi-vault-side__section" title={onLabel}>
        {onLabel.length > 40 ? `${onLabel.slice(0, 38)}…` : onLabel}
      </p>

      <nav className="esi-vault-side__nav" aria-label="Vault work">
        {ohItems.length > 0
          ? ohItems.map((oh) => (
              <button
                key={oh.id}
                type="button"
                className={`esi-vault-side__row esi-vault-side__row--work${
                  screen === `oh:${oh.id}` ? " is-active" : ""
                }`}
                onClick={() => onOpenScreen(`oh:${oh.id}`)}
                title={oh.title}
              >
                <span className="esi-vault-side__ico esi-vault-side__ico--work" aria-hidden>
                  <BranchIcon />
                </span>
                <span className="esi-vault-side__label">
                  OH #{oh.number}: {oh.title}
                </span>
              </button>
            ))
          : showHours ? (
              <button
                type="button"
                className={`esi-vault-side__row esi-vault-side__row--work${
                  hoursActive ? " is-active" : ""
                }`}
                onClick={() => onOpenScreen("office_hours")}
              >
                <span className="esi-vault-side__ico esi-vault-side__ico--work" aria-hidden>
                  <BranchIcon />
                </span>
                <span className="esi-vault-side__label">
                  {openPinups > 0 ? `Office Hours · ${openPinups}` : "Office Hours"}
                </span>
              </button>
            ) : null}

        {showChecks ? (
          <button
            type="button"
            className={`esi-vault-side__row esi-vault-side__row--work${
              screen === "checks" ? " is-active" : ""
            }`}
            onClick={() => onOpenScreen("checks")}
          >
            <span className="esi-vault-side__ico esi-vault-side__ico--work" aria-hidden>
              <BranchIcon />
            </span>
            <span className="esi-vault-side__label">Checks</span>
          </button>
        ) : null}

        {showPinups ? (
          <button
            type="button"
            className={`esi-vault-side__row esi-vault-side__row--work${
              screen === "pinups" ? " is-active" : ""
            }`}
            onClick={() => onOpenScreen("pinups")}
          >
            <span className="esi-vault-side__ico esi-vault-side__ico--work" aria-hidden>
              <BranchIcon />
            </span>
            <span className="esi-vault-side__label">PinUps</span>
          </button>
        ) : null}

        <button
          type="button"
          className={`esi-vault-side__row${screen === "experience" ? " is-active" : ""}`}
          onClick={() => onOpenScreen("experience")}
        >
          <span className="esi-vault-side__ico" aria-hidden>
            <GlobeIcon />
          </span>
          <span className="esi-vault-side__label">Browser</span>
        </button>

        <button
          type="button"
          className={`esi-vault-side__row${screen === "line" ? " is-active" : ""}`}
          onClick={() => onOpenScreen("line")}
        >
          <span className="esi-vault-side__glyph" aria-hidden>
            &gt;_
          </span>
          <span className="esi-vault-side__label">Terminal</span>
        </button>

        <button
          type="button"
          className={`esi-vault-side__row${screen === "sheets" ? " is-active" : ""}`}
          onClick={() => onOpenScreen("sheets")}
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
