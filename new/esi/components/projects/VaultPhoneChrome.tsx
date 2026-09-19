"use client";

import { type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Renders the floating dock against the browser viewport, outside app overflow. */
export function VaultPhoneChrome({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  if (!enabled) return <>{children}</>;
  if (typeof document === "undefined") return null;
  return createPortal(children, document.body);
}
