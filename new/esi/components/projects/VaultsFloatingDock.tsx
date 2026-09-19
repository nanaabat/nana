"use client";

import { type ReactNode, useEffect, useState } from "react";
import { VaultTraceIcon } from "@/components/vault/VaultTraceIcon";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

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

function VousIcon() {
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

/** Bottom dock: Verse / Vaurs / Trace+ / Vous / Vault (vault phone home). */
export function VaultsFloatingDock({
  surface,
  onSurface,
  onNewTrace,
  avatarUrl = null,
  avatarInitial = "V",
}: Props) {
  const av = sanitizeAvatarUrl(avatarUrl);
  const initial = (avatarInitial[0] || "V").toUpperCase();
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const scroller = document.querySelector(
      ".esi-workspace--vault-app .esi-workspace__content",
    );
    const readY = () =>
      scroller instanceof HTMLElement ? scroller.scrollTop : window.scrollY;
    const onScroll = () => setCompact(readY() > 28);
    onScroll();
    scroller?.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      scroller?.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <nav
      className={`esi-vaults-dock esi-vaults-dock--phone esi-vaults-dock--locked is-edge-bottom is-horizontal${
        compact ? " is-compact" : ""
      }`}
      aria-label="Vault home"
      data-dock-edge="bottom"
    >
      <DockIconBtn
        active={surface === "verse"}
        label="Verse"
        onClick={() => onSurface("verse")}
      >
        <VerseIcon />
      </DockIconBtn>
      <DockIconBtn
        active={surface === "vaurs"}
        label="Vaurs"
        onClick={() => onSurface("vaurs")}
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
        aria-label="Trace +"
        title="Trace +"
        onClick={onNewTrace}
      >
        <span className="esi-vaults-dock__icon" aria-hidden>
          <VaultTraceIcon size={18} />
        </span>
        <span className="esi-vaults-dock__label">Trace +</span>
      </button>
      <DockIconBtn
        active={surface === "vaultverse"}
        label="Vous"
        onClick={() => onSurface("vaultverse")}
      >
        <VousIcon />
      </DockIconBtn>
      <DockIconBtn
        active={surface === "vaults"}
        label="Vault"
        onClick={() => onSurface("vaults")}
      >
        <VaultIcon />
      </DockIconBtn>
    </nav>
  );
}

