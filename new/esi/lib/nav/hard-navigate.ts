"use client";

import type { MouseEvent } from "react";

/**
 * Next soft navigations between workspace/Explore tabs were aborting RSC
 * fetches (URL never changed). Prefer a full navigation for rail links.
 * Modified clicks (new tab, etc.) still use the normal href.
 */
export function onHardNavClick(href: string, e: MouseEvent<HTMLAnchorElement>) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  e.preventDefault();
  if (typeof window === "undefined") return;
  const path = href.split(/[?#]/)[0] || href;
  if (window.location.pathname === path && !href.includes("?") && !href.includes("#")) return;
  window.location.assign(href);
}

function isSearchPath(path: string | null | undefined): boolean {
  return Boolean(
    path?.startsWith("/explore/search") || path?.startsWith("/portfolio/search"),
  );
}

/** Soft II.I tab nav from /u/* or Search often aborts RSC (URL stuck or fetch cancelled). */
export function shouldHardNavIi1PhoneTab(
  pathname: string | null | undefined,
  targetHref?: string | null,
): boolean {
  if (pathname?.startsWith("/u/")) return true;
  const targetPath = targetHref?.split(/[?#]/)[0];
  if (isSearchPath(pathname) || isSearchPath(targetPath)) return true;
  return false;
}
