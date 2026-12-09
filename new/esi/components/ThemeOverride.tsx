"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  applyThemeAttribute,
  isDoudThemeHost,
  themeQueryValue,
  type SiteTheme,
} from "@/lib/theme/doud-theme-client";
import { isMarketingLightRoute } from "@/lib/theme/marketing-light-route";

function resolveTheme(pathname: string, host: string): SiteTheme {
  const forced = themeQueryValue(host);
  if (forced === "light" || forced === "dark") return forced;
  const followsOs =
    isDoudThemeHost(host) ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    document.documentElement.dataset.osFollow === "1";
  if (isMarketingLightRoute(pathname) && !followsOs) return "light";
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

/**
 * Syncs the theme attribute with OS light/dark (or ?doud-theme= / ?esi-theme=).
 * On wedoudin.com the attribute is data-doud-theme and the cookie is doud-theme.
 */
export function ThemeOverride() {
  const pathname = usePathname();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const embed = params.get("embed") === "1";
    const host = window.location.hostname;

    const sync = () => {
      applyThemeAttribute(host, resolveTheme(pathname, host));

      const embedClass = isDoudThemeHost(host) ? "doud-embed" : "esi-embed";
      const rootClass = isDoudThemeHost(host) ? "doud-embed-root" : "esi-embed-root";
      if (embed) {
        document.body.classList.add(embedClass);
        document.documentElement.classList.add(rootClass);
      } else {
        document.body.classList.remove(embedClass, "esi-embed", "doud-embed");
        document.documentElement.classList.remove(rootClass, "esi-embed-root", "doud-embed-root");
      }
    };

    sync();

    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => {
      if (!themeQueryValue(host)) sync();
    };
    mq.addEventListener("change", onChange);

    return () => mq.removeEventListener("change", onChange);
  }, [pathname]);

  return null;
}
