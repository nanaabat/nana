"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { readAppliedTheme, writeThemeCookie, type SiteTheme } from "@/lib/theme/doud-theme-client";

/**
 * When the pre-paint bootstrap resolves a different theme than the server
 * rendered (first visit without client hints), persist the cookie and refresh
 * once so the landing is server-rendered with the correct tree.
 */
export function LandingThemeSync({ serverTheme }: { serverTheme: SiteTheme }) {
  const router = useRouter();

  useEffect(() => {
    const clientTheme = readAppliedTheme();
    if (clientTheme === serverTheme) return;

    writeThemeCookie(window.location.hostname, clientTheme);
    router.refresh();
  }, [router, serverTheme]);

  return null;
}
