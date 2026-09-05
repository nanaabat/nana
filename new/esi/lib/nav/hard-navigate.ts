"use client";

import type { MouseEvent } from "react";
import { isPhonePagerShellPath, phonePagerRootId } from "@/lib/nav/phone-tabs";

/**
 * Next soft navigations between workspace/Explore tabs were aborting RSC
 * fetches (URL never changed). Prefer a full navigation for rail links.
 * Modified clicks (new tab, etc.) still use the normal href.
 *
 * Exception: Instagram-style soft nav between the five phone pager roots
 * (Ladder · Profile · Line · Search · Chronicle) so keep-alive can win.
 * Create / Insights / settings leave the shell and must hard-nav.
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

/** Soft II.I tab nav from /u/* often aborts RSC. Soft-nav pager roots for keep-alive. */
export function shouldHardNavIi1PhoneTab(
  pathname: string | null | undefined,
  targetHref?: string | null,
): boolean {
  if (pathname?.startsWith("/u/")) return true;
  const targetPath = targetHref?.split(/[?#]/)[0] ?? null;
  const fromRoot = phonePagerRootId(pathname);
  const toRoot = phonePagerRootId(targetPath);
  // Soft hop between exact pager roots (Instagram keep-alive).
  if (fromRoot && toRoot) return false;
  // Leave shell for Create / Insights / nested routes (soft Link was a no-op).
  if (
    isPhonePagerShellPath(pathname) &&
    targetPath &&
    !isPhonePagerShellPath(targetPath)
  ) {
    return true;
  }
  if (isSearchPath(pathname) || isSearchPath(targetPath)) return true;
  return false;
}
