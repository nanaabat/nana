"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { isIi1StandaloneDisplay } from "@/lib/ii1/standalone-display";

const INSTALL_DISMISS_KEY = "esi-ii1-install-banner";
const STANDALONE_HTML_CLASS = "ii1-standalone";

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

/**
 * Registers the II.I service worker on Explore, offers Add to Home Screen on phones,
 * and surfaces when a new install shell is ready.
 */
export function Ii1PwaRegister() {
  const [updateReady, setUpdateReady] = useState(false);
  const [showInstall, setShowInstall] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (!isIi1StandaloneDisplay()) return;
    root.classList.add(STANDALONE_HTML_CLASS);
    return () => root.classList.remove(STANDALONE_HTML_CLASS);
  }, []);

  useEffect(() => {
    /* Root layout still emits light/dark theme-color. "transparent" is ignored
     * by Safari/Chrome, which then paint a white frosted status strip. */
    const CLEAR = "#00000000";
    const metas = Array.from(document.querySelectorAll('meta[name="theme-color"]'));
    if (metas.length === 0) {
      const meta = document.createElement("meta");
      meta.setAttribute("name", "theme-color");
      meta.setAttribute("content", CLEAR);
      document.head.appendChild(meta);
      return;
    }
    const [first, ...rest] = metas;
    first.setAttribute("content", CLEAR);
    first.removeAttribute("media");
    rest.forEach((meta) => meta.remove());
  }, []);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    let registration: ServiceWorkerRegistration | null = null;
    let cancelled = false;

    function onControllerChange() {
      // New SW took control after reload request.
    }

    void navigator.serviceWorker
      .register("/ii1-sw.js", { scope: "/explore/", updateViaCache: "none" })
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

    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    const onVisible = () => {
      void registration?.update().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  useEffect(() => {
    if (isIi1StandaloneDisplay()) return;
    if (window.location.pathname.startsWith("/explore/install")) return;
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
    const reg = await navigator.serviceWorker.getRegistration("/explore/");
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

  if (updateReady && !isIi1StandaloneDisplay()) {
    return (
      <div className="ii1-pwa-update" role="status">
        <p className="ii1-pwa-update__text">A new II.I phone build is ready.</p>
        <button type="button" className="ii1-pwa-update__btn" onClick={() => void applyUpdate()}>
          Update now
        </button>
      </div>
    );
  }

  if (!showInstall) return null;

  const isIos = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);

  return (
    <div className="ii1-pwa-install" role="region" aria-label="Add II.I to your phone">
      <p className="ii1-pwa-install__text">
        {isIos
          ? "Install II.I on this iPhone: TestFlight or Share → Add to Home Screen."
          : "Add II.I to your Home Screen for a one-tap app."}
      </p>
      <div className="ii1-pwa-install__actions">
        {deferred ? (
          <button
            type="button"
            className="ii1-pwa-install__btn"
            onClick={() => void installAndroid()}
          >
            Add
          </button>
        ) : (
          <Link href="/explore/install" className="ii1-pwa-install__btn">
            {isIos ? "How" : "Add"}
          </Link>
        )}
        <button type="button" className="ii1-pwa-install__btn ii1-pwa-install__btn--ghost" onClick={dismissInstall}>
          Not now
        </button>
      </div>
    </div>
  );
}
