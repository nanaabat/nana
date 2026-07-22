"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const mq = window.matchMedia?.("(display-mode: standalone)")?.matches;
  const ios = "standalone" in navigator && (navigator as Navigator & { standalone?: boolean }).standalone;
  return Boolean(mq || ios);
}

function detectPlatform(): "ios" | "android" | "other" {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(ua)) return "ios";
  if (/android/i.test(ua)) return "android";
  return "other";
}

/** In-shell install guide for iPhone (Add to Home Screen) and Android (Install app). */
export function Ii1InstallGuide() {
  const [platform, setPlatform] = useState<"ios" | "android" | "other">("other");
  const [installed, setInstalled] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    setPlatform(detectPlatform());
    setInstalled(isStandalone());

    function onPrompt(e: BeforeInstallPromptEvent) {
      e.preventDefault();
      setDeferred(e);
    }
    window.addEventListener("beforeinstallprompt", onPrompt as EventListener);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt as EventListener);
  }, []);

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
    <section className="ii1-install" aria-label="Install II.I">
      <p className="ii1-install__eyebrow">II.I</p>
      <h1 className="ii1-install__title">Get the app on your phone</h1>
      <p className="ii1-install__lede">
        II.I installs from your browser. No App Store wait: open this page on your phone, then add it
        to your Home Screen.
      </p>

      {installed ? (
        <div className="ii1-install__done" role="status">
          II.I is already installed. Open it from your Home Screen.
          <Link href="/explore" className="ii1-install__cta">
            Open Home
          </Link>
        </div>
      ) : null}

      {!installed && platform === "ios" ? (
        <ol className="ii1-install__steps">
          <li>
            Tap the <strong>Share</strong> button in Safari (square with an arrow).
          </li>
          <li>
            Scroll and tap <strong>Add to Home Screen</strong>.
          </li>
          <li>
            Tap <strong>Add</strong>. The II.I icon appears on your Home Screen.
          </li>
        </ol>
      ) : null}

      {!installed && platform === "android" ? (
        <>
          <ol className="ii1-install__steps">
            <li>Open this page in Chrome on your phone.</li>
            <li>
              Tap <strong>Install</strong> below, or use the browser menu → <strong>Install app</strong>{" "}
              / <strong>Add to Home screen</strong>.
            </li>
          </ol>
          {deferred ? (
            <button type="button" className="ii1-install__cta" onClick={() => void installAndroid()}>
              Install II.I
            </button>
          ) : (
            <p className="ii1-install__hint">
              If Install is not ready yet, use Chrome menu → Install app. Stay on Explore for a moment
              so the app can register.
            </p>
          )}
        </>
      ) : null}

      {!installed && platform === "other" ? (
        <div className="ii1-install__steps ii1-install__steps--blocks">
          <div>
            <h2>iPhone</h2>
            <ol>
              <li>Open tryesi.com/explore in Safari.</li>
              <li>Share → Add to Home Screen → Add.</li>
            </ol>
          </div>
          <div>
            <h2>Android</h2>
            <ol>
              <li>Open tryesi.com/explore in Chrome.</li>
              <li>Menu → Install app (or Add to Home screen).</li>
            </ol>
          </div>
          {deferred ? (
            <button type="button" className="ii1-install__cta" onClick={() => void installAndroid()}>
              Install II.I
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="ii1-install__links">
        <Link href="/explore">Back to Home</Link>
        <Link href="/explore/phone">iPhone preview</Link>
      </div>
    </section>
  );
}
