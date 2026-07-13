"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";

/**
 * Keep the II.I icon rail mounted across Explore tabs so soft navigations
 * don't abort when each page remounts its own shell.
 * /explore/phone has its own device chrome.
 */
export function ExploreShellGate({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  if (pathname.startsWith("/explore/phone")) {
    return children;
  }
  return <Ii1DesktopShell>{children}</Ii1DesktopShell>;
}
