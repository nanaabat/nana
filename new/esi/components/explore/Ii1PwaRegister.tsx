"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

declare global {
  interface WindowEventMap {
    beforeinstallprompt: BeforeInstallPromptEvent;
  }
}

const DISMISS_KEY = "esi_ii1_install_dismissed";

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const display = window.matchMedia?.("(display-mode: standalone)")?.matches;
  const ios = "standalone" in navigator && (navigator as Navigator & { standalone?: boolean }).standalone;
  return Boolean(display || ios);
}

function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

/**
 * Registers the II.I service worker on Explore and surfaces an install CTA
 * (Android/Chrome prompt, or iOS Add to Home Screen hint).
 */
export function Ii1PwaRegister() {
  const pathname = usePathname() ?? "";
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [iosHint, setIosHint] = useState(false);
  const hideBanner =
    pathname.startsWith("/explore/install") || pathname.startsWith("/explore/phone");

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker
      .register("/ii1-sw.js", { scope: "/explore/", updateViaCache: "none" })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (isStandalone() || hideBanner) {
      setShowBanner(false);
      return;
    }
    try {
      if (sessionStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      // ignore
    }

    if (isIos()) {
      setIosHint(true);
      setShowBanner(true);
      return;
    }

    function onPrompt(e: BeforeInstallPromptEvent) {
      e.preventDefault();
      setDeferred(e);
      setShowBanner(true);
    }
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, [hideBanner]);

  function dismiss() {
    setShowBanner(false);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  }

  async function install() {
    if (iosHint || !deferred) {
      window.location.href = "/explore/install";
      return;
    }
    await deferred.prompt();
    try {
      await deferred.userChoice;
    } catch {
      // ignore
    }
    setDeferred(null);
    setShowBanner(false);
  }

  if (!showBanner || hideBanner) return null;

  return (
    <div className="ii1-install-banner" role="region" aria-label="Install II.I">
      <div className="ii1-install-banner__copy">
        <strong>Install II.I</strong>
        <span>
          {iosHint
            ? "Add to your Home Screen for the full phone app."
            : "Install on your phone for the full II.I app."}
        </span>
      </div>
      <div className="ii1-install-banner__actions">
        <button type="button" className="ii1-install-banner__btn" onClick={() => void install()}>
          {iosHint ? "How to install" : deferred ? "Install" : "Get app"}
        </button>
        <button type="button" className="ii1-install-banner__dismiss" onClick={dismiss} aria-label="Dismiss">
          Not now
        </button>
      </div>
    </div>
  );
}
