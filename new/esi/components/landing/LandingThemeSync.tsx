"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { EsiTheme } from "@/lib/theme/resolve-esi-theme";
import { THEME_COOKIE } from "@/lib/theme/resolve-server-landing-theme";

/**
 * When the pre-paint bootstrap resolves a different theme than the server
 * rendered (first visit without client hints), persist the cookie and refresh
 * once so the landing is server-rendered with the correct tree.
 */
export function LandingThemeSync({ serverTheme }: { serverTheme: EsiTheme }) {
  const router = useRouter();

  useEffect(() => {
    const clientTheme =
      document.documentElement.dataset.esiTheme === "dark" ? "dark" : "light";
    if (clientTheme === serverTheme) return;

    document.cookie = `${THEME_COOKIE}=${clientTheme}; path=/; max-age=31536000; SameSite=Lax`;
    router.refresh();
  }, [router, serverTheme]);

  return null;
}
