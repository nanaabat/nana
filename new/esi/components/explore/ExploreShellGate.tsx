"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";

/**
 * Keep the II.I phone chrome mounted across Explore tabs and `/u/[handle]`
 * so soft navigations do not flash full-viewport or remount the shell.
 * /explore/phone has its own device chrome. Public vault pages stay outside.
 */
export function ExploreShellGate({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  if (pathname.startsWith("/explore/phone")) {
    return children;
  }
  // /u/{handle}/{slug} and legacy /u/{handle}/vaults/{id} use vault hub chrome, not the II.I phone shell.
  if (/^\/u\/[^/]+\/.+/.test(pathname)) {
    return children;
  }
  return <Ii1DesktopShell>{children}</Ii1DesktopShell>;
}
