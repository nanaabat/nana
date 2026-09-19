"use client";

import { type ReactNode, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";

export const VAULT_PHONE_CHROME_ID = "esi-vault-phone-chrome";

/** Renders vault header/dock beside the scrollport, not inside it. */
export function VaultPhoneChrome({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  const [host, setHost] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    if (!enabled) {
      setHost(null);
      return;
    }
    setHost(document.getElementById(VAULT_PHONE_CHROME_ID));
  }, [enabled]);

  if (!enabled) return <>{children}</>;
  if (!host) return null;
  return createPortal(children, host);
}
