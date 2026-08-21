"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ABA_OS,
  II1_PRODUCT,
  abaOsHostFromUserAgent,
  isAbaOsStandaloneDisplay,
} from "@/lib/abaos/runtime";
import {
  ii1AltStoreInstallUrl,
  ii1IosHomeScreenSteps,
  ii1IosIpaDownloadUrl,
} from "@/lib/phone/ios-install";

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
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setPlatform(abaOsHostFromUserAgent(navigator.userAgent));
    setInstalled(isStandalone());
    setOrigin(window.location.origin);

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

  const iosSteps = useMemo(() => ii1IosHomeScreenSteps(), []);
  const altStoreUrl = useMemo(() => {
    if (!origin) return "";
    return ii1AltStoreInstallUrl(ii1IosIpaDownloadUrl(origin));
  }, [origin]);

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
        Esi&apos;s runtime for iPhone and Android. Install it on this phone. Esi ships the updates.
      </p>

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
          <Link href="/explore" className="ii1-install__cta">
            Open {II1_PRODUCT.mark} on this iPhone
          </Link>
          <p className="ii1-install__hint">
            Install on this iPhone (no computer). Safari only.
          </p>
          <ol className="ii1-install__steps">
            {iosSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="ii1-install__hint">
            That Home Screen icon is {II1_PRODUCT.phone.label} on {ABA_OS.name}. Full screen, one tap.
          </p>
          {altStoreUrl ? (
            <>
              <a href={altStoreUrl} className="ii1-install__cta ii1-install__cta--secondary">
                Install native IPA with AltStore
              </a>
              <p className="ii1-install__hint">
                Requires AltStore or SideStore already on this iPhone. Otherwise use Share → Add to
                Home Screen above.
              </p>
            </>
          ) : null}
          <a href="/api/phone/download/ios" className="ii1-install__cta ii1-install__cta--secondary">
            Download IPA (Sideloadly on a computer)
          </a>
          <ol className="ii1-install__steps">
            <li>
              On a computer, open Sideloadly, plug in this iPhone, sign in with your Apple ID, and
              install <strong>II.I-Phone.ipa</strong>.
            </li>
            <li>Open the {II1_PRODUCT.mark} icon for the Capacitor native shell.</li>
          </ol>
        </>
      ) : null}

      {!installed && platform === "android" ? (
        <>
          <a href="/api/phone/download/android" className="ii1-install__cta">
            Download {II1_PRODUCT.phone.label}
          </a>
          <ol className="ii1-install__steps">
            <li>
              Tap Download. Chrome saves <strong>II.I-Phone.apk</strong>.
            </li>
            <li>Allow this browser to install apps, then open the APK.</li>
            <li>
              Open the {II1_PRODUCT.mark} icon. That is the native phone app.
            </li>
          </ol>
          <p className="ii1-install__hint">
            If Download is not ready yet, use the browser menu → Install app as a fallback.
          </p>
          {deferred ? (
            <button
              type="button"
              className="ii1-install__cta ii1-install__cta--secondary"
              onClick={() => void installAndroid()}
            >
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
              {iosSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
              <li>Or Sideloadly / AltStore with II.I-Phone.ipa for the native shell.</li>
            </ol>
            <a href="/api/phone/download/ios" className="ii1-install__cta">
              Download iPhone IPA
            </a>
          </div>
          <div>
            <h2>Android</h2>
            <ol>
              <li>On the phone, tap Download II.I Phone.</li>
              <li>Allow the install, then open the APK.</li>
            </ol>
            <a href="/api/phone/download/android" className="ii1-install__cta">
              Download Android app
            </a>
          </div>
        </div>
      ) : null}

      <div className="ii1-install__links">
        <Link href="/explore">Back to Home</Link>
        <Link href="/explore/phone">II.I Phone preview</Link>
      </div>
    </section>
  );
}
