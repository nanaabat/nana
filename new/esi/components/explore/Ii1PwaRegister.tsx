"use client";

import { useEffect, useState } from "react";

/**
 * Registers the II.I service worker on Explore and surfaces when a new install shell is ready.
 */
export function Ii1PwaRegister() {
  const [updateReady, setUpdateReady] = useState(false);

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

  async function applyUpdate() {
    const reg = await navigator.serviceWorker.getRegistration("/explore/");
    const waiting = reg?.waiting;
    if (waiting) {
      waiting.postMessage({ type: "SKIP_WAITING" });
    }
    window.location.reload();
  }

  if (!updateReady) return null;

  return (
    <div className="ii1-pwa-update" role="status">
      <p className="ii1-pwa-update__text">A new II.I phone build is ready.</p>
      <button type="button" className="ii1-pwa-update__btn" onClick={() => void applyUpdate()}>
        Update now
      </button>
    </div>
  );
}
