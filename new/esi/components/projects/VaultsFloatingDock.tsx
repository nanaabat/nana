"use client";

import { type ReactNode } from "react";
import { useDockChromeGesture } from "@/hooks/useDockChromeGesture";
import { useDraggableDock } from "@/hooks/useDraggableDock";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

const DOCK_POS_KEY = "esi-vaults-dock-pos";

export type VaultsDockSurface = "verse" | "vaurs" | "vaultverse" | "vaults";

type Props = {
  surface: VaultsDockSurface;
  onSurface: (next: VaultsDockSurface) => void;
  /** Opens tracing paper (Moments / Seals), not new vault create. */
  onNewTrace: () => void;
  avatarUrl?: string | null;
  avatarInitial?: string;
};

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

function NewTraceIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" stroke="currentColor" strokeWidth="1.7" />
      <path d="M12 8.6v6.8M8.6 12h6.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function VaultverseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M6.2 12h11.6M12 6.2c1.7 1.9 2.55 3.8 2.55 5.8S13.7 16 12 17.8C10.3 16 9.45 14.1 9.45 12S10.3 8.1 12 6.2Z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}

function VaultIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4" y="5" width="16" height="14" rx="3.2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 5v14M16 5v14" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function DockIconBtn({
  active,
  label,
  onClick,
  children,
  className = "",
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`esi-vaults-dock__icon-btn${active ? " is-on" : ""}${className ? ` ${className}` : ""}`}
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

/** Draggable Verse / Vaurs / Trace+ / Vaultverse / Vault dock (vault phone home). */
export function VaultsFloatingDock({
  surface,
  onSurface,
  onNewTrace,
  avatarUrl = null,
  avatarInitial = "V",
}: Props) {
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
  const av = sanitizeAvatarUrl(avatarUrl);
  const initial = (avatarInitial[0] || "V").toUpperCase();

  return (
    <nav
      className={`esi-vaults-dock is-edge-${edge}${isVertical ? " is-vertical" : " is-horizontal"}${
        dragging ? " is-dragging" : ""
      }${!isDraggable ? " esi-vaults-dock--locked" : ""}`}
      aria-label="Vault home"
      data-dock-edge={edge}
      style={positionStyle}
      {...repositionPointerHandlers}
    >
      <DockIconBtn
        active={surface === "verse"}
        label="Verse"
        onClick={guardClick(() => onSurface("verse"))}
      >
        <VerseIcon />
      </DockIconBtn>
      <DockIconBtn
        active={surface === "vaurs"}
        label="Vaurs"
        onClick={guardClick(() => onSurface("vaurs"))}
        className="esi-vaults-dock__vaurs"
      >
        <span className="esi-vaults-dock__avatar" aria-hidden>
          {av ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={av} alt="" />
          ) : (
            initial
          )}
        </span>
      </DockIconBtn>
      <button
        type="button"
        className="esi-vaults-dock__new"
        aria-label="New Trace"
        title="New Trace"
        onClick={guardClick(onNewTrace)}
      >
        <span className="esi-vaults-dock__icon" aria-hidden>
          <NewTraceIcon />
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
        active={surface === "vaults"}
        label="Vault"
        onClick={guardClick(() => onSurface("vaults"))}
      >
        <VaultIcon />
      </DockIconBtn>
    </nav>
  );
}
