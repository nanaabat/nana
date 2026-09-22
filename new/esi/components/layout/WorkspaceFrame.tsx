"use client";

import { useEffect, useId, useState } from "react";
import { usePathname } from "next/navigation";
import { isVaultProductHost } from "@/lib/config/public-hosts";
import type { WorkspaceChromeMode } from "@/lib/workspace/nav";

type WorkspaceFrameProps = {
  chromeMode: WorkspaceChromeMode;
  rail: React.ReactNode;
  children: React.ReactNode;
  /** vault.tryesi.com: fullscreen vault app; rail is dockable, not always-on chrome. */
  vaultApp?: boolean;
  /** Vault detail: full-bleed canvas. Folder rail keeps project name + profile. */
  vaultDetail?: boolean;
};

const VAULT_RAIL_KEY = "esi-vault-app-rail";

/**
 * Workspace chrome with a phone drawer for the left rail.
 * Below 720px the rail is off-canvas; Menu opens it as an overlay.
 * On vault.tryesi.com the rail starts hidden (fullscreen vault) and can be docked.
 */
export function WorkspaceFrame({
  chromeMode,
  rail,
  children,
  vaultApp = false,
  vaultDetail = false,
}: WorkspaceFrameProps) {
  const pathname = usePathname() ?? "/";
  const [navOpen, setNavOpen] = useState(false);
  const [railDocked, setRailDocked] = useState(false);
  const [hostReady, setHostReady] = useState(false);
  const panelId = useId();

  useEffect(() => {
    setHostReady(true);
  }, []);

  const vaultHost =
    vaultApp || (hostReady && isVaultProductHost(window.location.hostname));

  useEffect(() => {
    if (!vaultHost) return;
    try {
      setRailDocked(localStorage.getItem(VAULT_RAIL_KEY) === "1");
    } catch {
      setRailDocked(false);
    }
  }, [vaultHost]);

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

  function toggleRailDocked() {
    setRailDocked((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(VAULT_RAIL_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }

  useEffect(() => {
    if (!vaultHost) return;
    const onOpen = () => setNavOpen(true);
    window.addEventListener("esi-vault-open-rail", onOpen);
    return () => window.removeEventListener("esi-vault-open-rail", onOpen);
  }, [vaultHost]);

  useEffect(() => {
    if (!vaultHost) return;
    const root = document.documentElement;
    const probe = document.createElement("div");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText =
      "position:fixed;left:0;top:0;width:0;pointer-events:none;visibility:hidden;";
    document.body.appendChild(probe);

    const apply = () => {
      probe.style.height = "100lvh";
      probe.style.bottom = "auto";
      const lvh = probe.getBoundingClientRect().height || 0;
      probe.style.height = "auto";
      probe.style.bottom = "0px";
      const visual = probe.getBoundingClientRect().height || window.innerHeight;
      probe.style.paddingBottom = "env(safe-area-inset-bottom, 0px)";
      const safe = Number.parseFloat(getComputedStyle(probe).paddingBottom) || 0;
      probe.style.paddingBottom = "";
      const h = Math.max(lvh, visual + (lvh <= visual + 1 ? safe : 0), window.innerHeight);
      root.style.setProperty("--esi-vault-shell-h", `${Math.round(h)}px`);
    };

    apply();
    window.visualViewport?.addEventListener("resize", apply);
    window.addEventListener("resize", apply);
    window.addEventListener("orientationchange", apply);
    return () => {
      window.visualViewport?.removeEventListener("resize", apply);
      window.removeEventListener("resize", apply);
      window.removeEventListener("orientationchange", apply);
      probe.remove();
      root.style.removeProperty("--esi-vault-shell-h");
    };
  }, [vaultHost]);

  return (
    <div
      className={`esi-workspace esi-workspace--${chromeMode}${
        navOpen ? " is-mobile-nav-open" : ""
      }${vaultHost ? " esi-workspace--vault-app" : ""}${
        vaultHost && !railDocked ? " esi-workspace--vault-rail-hidden" : ""
      }${vaultHost && railDocked ? " esi-workspace--vault-rail-docked" : ""}${
        vaultDetail ? " esi-workspace--vault-detail" : ""
      }`}
    >
      {navOpen ? (
        <button
          type="button"
          className="esi-workspace__mobile-nav-backdrop"
          aria-label="Close menu"
          onClick={() => setNavOpen(false)}
        />
      ) : null}

      {rail ? (
        <div id={panelId} className="esi-workspace__rail-slot">
          {rail}
        </div>
      ) : (
        <div id={panelId} className="esi-workspace__rail-slot esi-workspace__rail-slot--empty" hidden />
      )}

      <div className="esi-workspace__main">
        {vaultHost ? (
          <div className="esi-workspace__vault-rail-tools" data-desktop-only>
            <button
              type="button"
              className="esi-workspace__vault-rail-toggle"
              aria-pressed={railDocked}
              aria-controls={panelId}
              onClick={toggleRailDocked}
              title={railDocked ? "Hide Esi menu" : "Show Esi menu"}
            >
              {railDocked ? "Hide menu" : "Show menu"}
            </button>
          </div>
        ) : (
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
        )}
        {children}
      </div>
    </div>
  );
}
