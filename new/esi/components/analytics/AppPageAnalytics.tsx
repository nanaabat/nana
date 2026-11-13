"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { surfaceForPath } from "@/lib/analytics/app-surfaces";
import { useSiteDataAnalyticsEnabled } from "@/components/analytics/use-site-data-analytics";

const SESSION_KEY = "esi_app_sid";

function getSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  let sid = sessionStorage.getItem(SESSION_KEY);
  if (!sid) {
    sid = crypto.randomUUID().replace(/-/g, "").slice(0, 24);
    sessionStorage.setItem(SESSION_KEY, sid);
  }
  return sid;
}

function detectTheme(): "dark" | "light" {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.esiTheme === "dark" ? "dark" : "light";
}

/** Tracks page views for pricing, dashboard, studio, and all non-landing surfaces. */
export function AppPageAnalytics() {
  const pathname = usePathname() ?? "/";
  const lastPathRef = useRef<string | null>(null);
  const siteDataEnabled = useSiteDataAnalyticsEnabled();

  useEffect(() => {
    if (!siteDataEnabled) return;
    if (!pathname || pathname === lastPathRef.current) return;
    lastPathRef.current = pathname;

    const { surface } = surfaceForPath(pathname);
    if (surface === "landing") return;

    const body = JSON.stringify({
      session_id: getSessionId(),
      path: `${pathname}${window.location.search}${window.location.hash}`,
      referrer: document.referrer || undefined,
      theme: detectTheme(),
      viewport_w: window.innerWidth,
    });

    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/analytics/page", new Blob([body], { type: "application/json" }));
      return;
    }

    void fetch("/api/analytics/page", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    });
  }, [pathname, siteDataEnabled]);

  return null;
}
