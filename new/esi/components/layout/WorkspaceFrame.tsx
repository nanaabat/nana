"use client";

import { useEffect, useId, useState } from "react";
import { usePathname } from "next/navigation";
import type { WorkspaceChromeMode } from "@/lib/workspace/nav";

type WorkspaceFrameProps = {
  chromeMode: WorkspaceChromeMode;
  rail: React.ReactNode;
  children: React.ReactNode;
};

/**
 * Workspace chrome with a phone drawer for the left rail.
 * Below 720px the rail is off-canvas; Menu opens it as an overlay.
 */
export function WorkspaceFrame({ chromeMode, rail, children }: WorkspaceFrameProps) {
  const pathname = usePathname() ?? "/";
  const [navOpen, setNavOpen] = useState(false);
  const panelId = useId();

  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [navOpen]);

  return (
    <div
      className={`esi-workspace esi-workspace--${chromeMode}${navOpen ? " is-mobile-nav-open" : ""}`}
    >
      {navOpen ? (
        <button
          type="button"
          className="esi-workspace__mobile-nav-backdrop"
          aria-label="Close menu"
          onClick={() => setNavOpen(false)}
        />
      ) : null}

      <div id={panelId} className="esi-workspace__rail-slot">
        {rail}
      </div>

      <div className="esi-workspace__main">
        <div className="esi-workspace__mobile-bar">
          <button
            type="button"
            className="esi-workspace__mobile-nav-toggle"
            aria-expanded={navOpen}
            aria-controls={panelId}
            onClick={() => setNavOpen((v) => !v)}
          >
            {navOpen ? "Close" : "Menu"}
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
