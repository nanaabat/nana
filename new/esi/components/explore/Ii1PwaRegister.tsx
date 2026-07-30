"use client";

import { useEffect } from "react";

/**
 * Registers the II.I service worker on Explore (install CTA lives on /explore/install only).
 */
export function Ii1PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker
      .register("/ii1-sw.js", { scope: "/explore/", updateViaCache: "none" })
      .catch(() => undefined);
  }, []);

  return null;
}
