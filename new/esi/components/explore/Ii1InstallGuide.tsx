"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ABA_OS,
  II1_PRODUCT,
  abaOsHostFromUserAgent,
  isAbaOsStandaloneDisplay,
} from "@/lib/abaos/runtime";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

type Host = ReturnType<typeof abaOsHostFromUserAgent>;

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return isAbaOsStandaloneDisplay({
    displayModeStandalone: Boolean(window.matchMedia?.("(display-mode: standalone)")?.matches),
    iosNavigatorStandalone: Boolean(
      "standalone" in navigator && (navigator as Navigator & { standalone?: boolean }).standalone,
    ),
  });
}

/** Install II.I Phone on Aba OS (iPhone and Android hosts). */
export function Ii1InstallGuide() {
  const [platform, setPlatform] = useState<Host>("other");
  const [installed, setInstalled] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [updateReady, setUpdateReady] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    setPlatform(abaOsHostFromUserAgent(navigator.userAgent));
    setInstalled(isStandalone());

    function onPrompt(e: BeforeInstallPromptEvent) {
      e.preventDefault();
      setDeferred(e);
    }
    window.addEventListener("beforeinstallprompt", onPrompt as EventListener);

    let cancelled = false;
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.getRegistration("/explore/").then((reg) => {
        if (!reg || cancelled) return;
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
      });
    }

    return () => {
      cancelled = true;
      window.removeEventListener("beforeinstallprompt", onPrompt as EventListener);
    };
  }, []);

  async function checkForUpdate() {
    if (!("serviceWorker" in navigator)) return;
    setChecking(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/explore/");
      await reg?.update();
      if (reg?.waiting) setUpdateReady(true);
    } catch {
      // ignore
    } finally {
      setChecking(false);
    }
  }

  async function applyUpdate() {
    const reg = await navigator.serviceWorker.getRegistration("/explore/");
    reg?.waiting?.postMessage({ type: "SKIP_WAITING" });
    window.location.reload();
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
    setInstalled(isStandalone());
  }

  return (
    <section className="ii1-install" aria-label={`Install ${II1_PRODUCT.phone.label}`}>
      <p className="ii1-install__eyebrow">{ABA_OS.name}</p>
      <h1 className="ii1-install__title">Get {II1_PRODUCT.phone.label}</h1>
      <p className="ii1-install__lede">
        {II1_PRODUCT.phone.label} is the phone version of {II1_PRODUCT.mark}. It runs on {ABA_OS.name},
        Esi&apos;s runtime for iPhone and Android. You install it on this phone. Esi ships the updates.
        No store listing.
      </p>

      {!installed ? (
        <a href="/api/phone/download/android" className="ii1-install__cta">
          Download Android app
        </a>
      ) : null}

      {installed ? (
        <div className="ii1-install__done" role="status">
          {II1_PRODUCT.phone.label} is installed on {ABA_OS.name} on this device.
          <div className="ii1-install__done-actions">
            <Link href="/explore" className="ii1-install__cta">
              Open {II1_PRODUCT.mark}
            </Link>
            <button
              type="button"
              className="ii1-install__cta ii1-install__cta--secondary"
              onClick={() => void checkForUpdate()}
              disabled={checking}
            >
              {checking ? "Checking…" : "Check for update"}
            </button>
          </div>
          {updateReady ? (
            <div className="ii1-install__update">
              <p>A new {II1_PRODUCT.phone.label} build is ready on {ABA_OS.name}.</p>
              <button type="button" className="ii1-install__cta" onClick={() => void applyUpdate()}>
                Update now
              </button>
            </div>
          ) : (
            <p className="ii1-install__hint">
              After Esi promotes a build, open this screen and tap Check for update, or reopen the
              Home Screen icon once.
            </p>
          )}
        </div>
      ) : null}

      {!installed && platform === "ios" ? (
        <>
          <a href="/api/phone/download/ios" className="ii1-install__cta">
            Download {II1_PRODUCT.phone.label} (iPhone)
          </a>
          <ol className="ii1-install__steps">
            <li>
              Download <strong>II.I-Phone.ipa</strong> (built on Esi&apos;s virtual Mac in CI).
            </li>
            <li>
              On a computer, open <strong>Sideloadly</strong> or <strong>AltStore</strong>, plug in
              this iPhone, sign in with your Apple ID, and install the IPA.
            </li>
            <li>
              Open the {II1_PRODUCT.mark} icon. That is the native phone app on {ABA_OS.name}.
            </li>
          </ol>
          <p className="ii1-install__hint">
            No computer right now? Use Share → Add to Home Screen for the browser shell until you
            can sideload the IPA.
          </p>
          <ol className="ii1-install__steps">
            <li>
              Tap <strong>Share</strong> (square with an arrow).
            </li>
            <li>
              Tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.
            </li>
          </ol>
        </>
      ) : null}

      {!installed && platform === "android" ? (
        <>
          <a href="/api/phone/download/android" className="ii1-install__cta">
            Download {II1_PRODUCT.phone.label}
          </a>
          <ol className="ii1-install__steps">
            <li>Tap Download. Chrome saves <strong>II.I-Phone.apk</strong>.</li>
            <li>
              Allow this browser to install apps, then open the APK.
            </li>
            <li>
              Open the {II1_PRODUCT.mark} icon. That is the native phone app.
            </li>
          </ol>
          <p className="ii1-install__hint">
            If Download is not ready yet, use the browser menu → Install app as a fallback.
          </p>
          {deferred ? (
            <button type="button" className="ii1-install__cta ii1-install__cta--secondary" onClick={() => void installAndroid()}>
              Install from browser
            </button>
          ) : null}
        </>
      ) : null}

      {!installed && platform === "other" ? (
        <div className="ii1-install__steps ii1-install__steps--blocks">
          <div>
            <h2>iPhone</h2>
            <ol>
              <li>Download II.I-Phone.ipa from this page.</li>
              <li>Sideloadly or AltStore on a computer installs it on the phone.</li>
            </ol>
            <a href="/api/phone/download/ios" className="ii1-install__cta">
              Download iPhone app
            </a>
          </div>
          <div>
            <h2>Android</h2>
            <ol>
              <li>On the phone, tap Download II.I Phone.</li>
              <li>Allow the install, then open the APK.</li>
            </ol>
          </div>
          {deferred ? (
            <button type="button" className="ii1-install__cta" onClick={() => void installAndroid()}>
              Install from browser
            </button>
          ) : null}
          <a href="/api/phone/download/android" className="ii1-install__cta">
            Download Android app
          </a>
        </div>
      ) : null}

      <div className="ii1-install__links">
        <Link href="/explore">Back to Home</Link>
        <Link href="/explore/phone">II.I Phone preview</Link>
      </div>
    </section>
  );
}
