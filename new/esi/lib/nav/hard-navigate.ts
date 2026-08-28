"use client";

import type { MouseEvent } from "react";

export function onHardNavClick(href: string, e: MouseEvent<HTMLAnchorElement>) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  e.preventDefault();
  if (typeof window === "undefined") return;
  const path = href.split(/[?#]/)[0] || href;
  if (window.location.pathname === path && !href.includes("?") && !href.includes("#")) return;
  window.location.assign(href);
}

function pathFromHref(href: string | null | undefined): string {
  return href?.split(/[?#]/)[0] || href || "";
}

export function isExploreSearchPath(pathname: string | null | undefined): boolean {
  return Boolean(pathname?.startsWith("/explore/search"));
}

/** /explore/search and /u/* must hard-nav on phone (soft nav aborts RSC on mobile Safari). */
export function shouldHardNavIi1PhoneTab(
  pathname: string | null | undefined,
  targetHref?: string | null,
): boolean {
  if (pathname?.startsWith("/u/")) return true;
  if (isExploreSearchPath(pathname)) return true;
  if (isExploreSearchPath(pathFromHref(targetHref))) return true;
  return false;
}
