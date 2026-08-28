"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";

/**
 * Keep the II.I phone chrome mounted across Explore tabs, `/u/[handle]`, and
 * public vault pages (`/u/[handle]/[slug]`) so Search and nav stay available.
 * /explore/phone has its own device chrome.
 */
export function ExploreShellGate({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  if (pathname.startsWith("/explore/phone")) {
    return children;
  }
  return <Ii1DesktopShell>{children}</Ii1DesktopShell>;
}
