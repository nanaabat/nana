"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { isVaultProductHost } from "@/lib/config/public-hosts";
import { isIi1StandaloneDisplay, syncAppleStatusBarStyle } from "@/lib/ii1/standalone-display";

const INSTALL_DISMISS_KEY = "esi-vault-install-banner";
const STANDALONE_HTML_CLASS = "esi-vault-standalone";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

function isPhoneBrowse(): boolean {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent;
  if (/iphone|ipad|ipod|android/i.test(ua)) return true;
  const coarse = window.matchMedia?.("(pointer: coarse)")?.matches;
  return Boolean(coarse && window.innerWidth <= 860);
}

function isVaultHostClient(): boolean {
  if (typeof window === "undefined") return false;
  return isVaultProductHost(window.location.hostname);
}

/**
 * Registers the Vault (esi) service worker on vault.tryesi.com,
 * offers Add to Home Screen on phones, and marks standalone display.
 */
export function VaultPwaRegister() {
  const [updateReady, setUpdateReady] = useState(false);
  const [showInstall, setShowInstall] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (!isVaultHostClient()) return;
    const root = document.documentElement;
    const standalone = isIi1StandaloneDisplay();
    syncAppleStatusBarStyle(standalone);
    root.classList.add("esi-vault-app");
    if (standalone) root.classList.add(STANDALONE_HTML_CLASS);
    return () => {
      root.classList.remove("esi-vault-app");
      root.classList.remove(STANDALONE_HTML_CLASS);
    };
  }, []);

  useEffect(() => {
    if (!isVaultHostClient()) return;
    if (!("serviceWorker" in navigator)) return;

    let registration: ServiceWorkerRegistration | null = null;
    let cancelled = false;

    void navigator.serviceWorker
      .register("/vault-sw.js", { scope: "/", updateViaCache: "none" })
      .then((reg) => {
        if (cancelled) return;
        registration = reg;
        if (reg.waiting) setUpdateReady(true);
        reg.addEventListener("updatefound", () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) {
              setUpdateReady(true);
            }
          });
        });
        void reg.update().catch(() => undefined);
      })
      .catch(() => undefined);

    const onVisible = () => {
      void registration?.update().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    if (!isVaultHostClient()) return;
    if (isIi1StandaloneDisplay()) return;
    if (window.location.pathname.startsWith("/projects/install")) return;
    if (!isPhoneBrowse()) return;
    try {
      if (sessionStorage.getItem(INSTALL_DISMISS_KEY) === "1") return;
    } catch {
      // ignore
    }
    setShowInstall(true);

    function onPrompt(e: Event) {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    }
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const applyUpdate = useCallback(async () => {
    const reg = await navigator.serviceWorker.getRegistration("/");
    const waiting = reg?.waiting;
    if (waiting) {
      waiting.postMessage({ type: "SKIP_WAITING" });
    }
    window.location.reload();
  }, []);

  useEffect(() => {
    if (!updateReady || !isIi1StandaloneDisplay()) return;
    void applyUpdate();
  }, [applyUpdate, updateReady]);

  function dismissInstall() {
    try {
      sessionStorage.setItem(INSTALL_DISMISS_KEY, "1");
    } catch {
      // ignore
    }
    setShowInstall(false);
  }

  async function installAndroid() {
    if (!deferred) return;
    await deferred.prompt();
    try {
      await deferred.userChoice;
    } catch {
      // ignore
    }
    setDeferred(null);
    if (isIi1StandaloneDisplay()) setShowInstall(false);
  }

  if (!isVaultHostClient()) return null;

  if (updateReady && !isIi1StandaloneDisplay()) {
    return (
      <div className="esi-vault-pwa-update" role="status">
        <p className="esi-vault-pwa-update__text">A new esi phone build is ready.</p>
        <button type="button" className="esi-vault-pwa-update__btn" onClick={() => void applyUpdate()}>
          Update now
        </button>
      </div>
    );
  }

  if (!showInstall) return null;

  const isIos = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);

  return (
    <div className="esi-vault-pwa-install" role="region" aria-label="Install esi">
      <p className="esi-vault-pwa-install__text">
        {isIos
          ? "Install esi on this iPhone: Share → Add to Home Screen."
          : "Install esi on this Android: Add to Home Screen for a one-tap app."}
      </p>
      <div className="esi-vault-pwa-install__actions">
        {deferred ? (
          <button
            type="button"
            className="esi-vault-pwa-install__btn"
            onClick={() => void installAndroid()}
          >
            Add
          </button>
        ) : (
          <Link href="/projects/install" className="esi-vault-pwa-install__btn">
            {isIos ? "How" : "Add"}
          </Link>
        )}
        <button
          type="button"
          className="esi-vault-pwa-install__btn esi-vault-pwa-install__btn--ghost"
          onClick={dismissInstall}
        >
          Not now
        </button>
      </div>
    </div>
  );
}
