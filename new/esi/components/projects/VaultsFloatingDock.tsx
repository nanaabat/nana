"use client";

import { type ReactNode } from "react";
import { useDockChromeGesture } from "@/hooks/useDockChromeGesture";
import { useDraggableDock } from "@/hooks/useDraggableDock";

const DOCK_POS_KEY = "esi-vaults-dock-pos";

export type VaultsDockSurface = "vaurs" | "vaults" | "vaultverse" | "verse";

type Props = {
  surface: VaultsDockSurface;
  onSurface: (next: VaultsDockSurface) => void;
  onNewVault: () => void;
  canCreate: boolean;
};

function VaursIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="9" r="3.2" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M6.2 18.2c1.4-2.4 3.4-3.6 5.8-3.6s4.4 1.2 5.8 3.6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function VaultsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4" y="5" width="16" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 5v14M16 5v14" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function NewVaultIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="8.25" stroke="currentColor" strokeWidth="1.7" />
      <path d="M12 8.5v7M8.5 12h7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function VaultverseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="8.25" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M4.5 12h15M12 4.5c2.4 2.6 3.6 5.2 3.6 7.5S14.4 16.9 12 19.5C9.6 16.9 8.4 14.3 8.4 12S9.6 7.1 12 4.5Z"
        stroke="currentColor"
        strokeWidth="1.45"
      />
    </svg>
  );
}

function VerseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M5 7.5h14M5 12h10M5 16.5h12"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function DockIconBtn({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`esi-vaults-dock__icon-btn${active ? " is-on" : ""}`}
      aria-current={active ? "page" : undefined}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <span className="esi-vaults-dock__icon" aria-hidden>
        {children}
      </span>
      <span className="esi-vaults-dock__label">{label}</span>
    </button>
  );
}

/** Draggable Vaurs / Vaults / + / Vaultverse / Verse dock (Line dock pattern). */
export function VaultsFloatingDock({ surface, onSurface, onNewVault, canCreate }: Props) {
  const {
    edge,
    dragging,
    isDraggable,
    isVertical,
    repositionPointerHandlers,
    positionStyle,
  } = useDraggableDock(DOCK_POS_KEY, {
    lockedBottom: false,
    disableAtMinWidth: undefined,
  });

  const { guardClick } = useDockChromeGesture({ dragging });

  return (
    <nav
      className={`esi-vaults-dock is-edge-${edge}${isVertical ? " is-vertical" : " is-horizontal"}${
        dragging ? " is-dragging" : ""
      }${!isDraggable ? " esi-vaults-dock--locked" : ""}`}
      aria-label="Vaults navigation"
      data-dock-edge={edge}
      style={positionStyle}
      {...repositionPointerHandlers}
    >
      <DockIconBtn
        active={surface === "vaurs"}
        label="Vaurs"
        onClick={guardClick(() => onSurface("vaurs"))}
      >
        <VaursIcon />
      </DockIconBtn>
      <DockIconBtn
        active={surface === "vaults"}
        label="Vaults"
        onClick={guardClick(() => onSurface("vaults"))}
      >
        <VaultsIcon />
      </DockIconBtn>
      <button
        type="button"
        className="esi-vaults-dock__new"
        aria-label="New vault"
        title="New vault"
        disabled={!canCreate}
        onClick={guardClick(onNewVault)}
      >
        <span className="esi-vaults-dock__icon" aria-hidden>
          <NewVaultIcon />
        </span>
        <span className="esi-vaults-dock__label">New</span>
      </button>
      <DockIconBtn
        active={surface === "vaultverse"}
        label="Vaultverse"
        onClick={guardClick(() => onSurface("vaultverse"))}
      >
        <VaultverseIcon />
      </DockIconBtn>
      <DockIconBtn
        active={surface === "verse"}
        label="Verse"
        onClick={guardClick(() => onSurface("verse"))}
      >
        <VerseIcon />
      </DockIconBtn>
    </nav>
  );
}
