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
