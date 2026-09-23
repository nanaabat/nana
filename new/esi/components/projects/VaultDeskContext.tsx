"use client";

import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

type VaultDeskValue = {
  experienceOpen: boolean;
  screenEl: HTMLElement | null;
};

const VaultDeskContext = createContext<VaultDeskValue>({
  experienceOpen: false,
  screenEl: null,
});

export function VaultDeskProvider({
  experienceOpen,
  screenEl,
  children,
}: VaultDeskValue & { children: ReactNode }) {
  return (
    <VaultDeskContext.Provider value={{ experienceOpen, screenEl }}>
      {children}
    </VaultDeskContext.Provider>
  );
}

/** CAD Experience paints into VaultHub's right screen (Cursor Simple Browser slot). */
export function VaultExperiencePortal({ children }: { children: ReactNode }) {
  const { experienceOpen, screenEl } = useContext(VaultDeskContext);
  if (!experienceOpen || !screenEl) return null;
  return createPortal(children, screenEl);
}
