"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useDraggableDock } from "@/hooks/useDraggableDock";

const DOCK_POS_KEY = "esi-vault-detail-dock-pos";
const PHONE_MQ = "(max-width: 720px)";

function seedDesktopDefaultEdge() {
  if (typeof window === "undefined") return;
  if (window.matchMedia(PHONE_MQ).matches) return;
  try {
    if (!window.localStorage.getItem(DOCK_POS_KEY)) {
      window.localStorage.setItem(DOCK_POS_KEY, JSON.stringify({ edge: "left", slide: 0 }));
    }
  } catch {
    /* ignore */
  }
}

type Props = {
  children: ReactNode;
};

/**
 * Vault detail section dock: flush bottom on phone; compact glass rail on
 * laptop/desktop with drag to left / right / top / bottom.
 */
export function VaultDetailDock({ children }: Props) {
  const [isPhone, setIsPhone] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(PHONE_MQ).matches : false
  );

  useEffect(() => {
    seedDesktopDefaultEdge();
    const mq = window.matchMedia(PHONE_MQ);
    const sync = () => setIsPhone(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const { edge, dragging, isDraggable, isVertical, repositionPointerHandlers, positionStyle } =
    useDraggableDock(DOCK_POS_KEY, {
      lockedBottom: isPhone,
      edgeInset: isPhone ? "0px" : "0.55rem",
    });

  return (
    <nav
      className={`esi-vault-detail-dock esi-vault-desk__tabs is-edge-${edge}${
        isVertical ? " is-vertical" : " is-horizontal"
      }${dragging ? " is-dragging" : ""}${isDraggable ? " is-draggable" : " is-phone"}${
        isPhone ? " is-flush" : ""
      }`}
      style={isPhone ? undefined : positionStyle}
      data-dock-edge={edge}
      aria-label="Vault sections"
      title={isDraggable ? "Drag to move dock" : undefined}
      {...(isDraggable ? repositionPointerHandlers : {})}
    >
      {isDraggable ? (
        <span className="esi-vault-detail-dock__grip" aria-hidden title="Drag" />
      ) : null}
      <div className="esi-vault-detail-dock__items">{children}</div>
    </nav>
  );
}
