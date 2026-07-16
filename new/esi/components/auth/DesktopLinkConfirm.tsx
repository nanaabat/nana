"use client";

import { DesktopConnectClient } from "@/components/auth/DesktopConnectClient";

/** Legacy /login/desktop-link confirm UI (same auto-connect path as /desktop/connect). */
export function DesktopLinkConfirm({
  exchangeKeyHash,
  userEmail,
}: {
  exchangeKeyHash: string;
  userEmail: string;
}) {
  return <DesktopConnectClient exchangeKeyHash={exchangeKeyHash} userEmail={userEmail} />;
}
