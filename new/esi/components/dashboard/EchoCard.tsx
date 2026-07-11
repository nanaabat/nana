"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { RhinoConnectWizard } from "@/components/rhino/RhinoConnectWizard";
import { useSubscriptionActivation } from "@/hooks/useSubscriptionActivation";
import type { OooSessionPayload } from "@/lib/ooo/session";

type EchoStatus = {
  signed_in: boolean;
  ready?: boolean;
  block_reason?: string | null;
  last_moment_at?: string | null;
  last_moment_label?: string | null;
};

type Props = {
  /** From server layout card renders immediately instead of staying invisible. */
  signedIn?: boolean;
  /** Open setup wizard on first paint (Echo page, post-checkout). */
  defaultSetupOpen?: boolean;
};

function timeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.floor(ms / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function EchoCard({ signedIn = false, defaultSetupOpen = false }: Props) {
  const searchParams = useSearchParams();
  const openFromUrl = searchParams.get("echo") === "setup";
  const checkoutSuccess = searchParams.get("checkout") === "success";

  const [status, setStatus] = useState<EchoStatus | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [setupOpen, setSetupOpen] = useState(defaultSetupOpen || openFromUrl || checkoutSuccess);
  const [session, setSession] = useState<OooSessionPayload | null>(null);
  const [sessionLoading, setSessionLoading] = useState(false);

  const { activating, active: subActive, timedOut } = useSubscriptionActivation({
    checkoutSuccess,
    initiallyActive: false,
  });

  useEffect(() => {
    if (openFromUrl || checkoutSuccess || defaultSetupOpen) setSetupOpen(true);
  }, [openFromUrl, checkoutSuccess, defaultSetupOpen]);

  useEffect(() => {
    let cancelled = false;
    async function loadStatus() {
      try {
        const res = await fetch("/api/echo/status", { credentials: "include", cache: "no-store" });
        if (!res.ok) {
          if (!cancelled) setLoadError(true);
          return;
        }
        const json = (await res.json()) as EchoStatus;
        if (!cancelled) {
          setStatus(json);
          setLoadError(false);
        }
      } catch {
        if (!cancelled) setLoadError(true);
      }
    }
    void loadStatus();
    return () => {
      cancelled = true;
    };
  }, [subActive, activating]);

  useEffect(() => {
    if (!setupOpen || !status?.ready) return;
    let cancelled = false;
    setSessionLoading(true);
    void (async () => {
      try {
        const res = await fetch("/api/ooo/session", { credentials: "include", cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as OooSessionPayload;
        if (!cancelled) setSession(json);
      } finally {
        if (!cancelled) setSessionLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setupOpen, status?.ready]);

  const showCard = signedIn || status?.signed_in;
  if (!showCard) return null;

  const loading = (!status && !loadError) || (checkoutSuccess && activating);
  const needsSubscription =
    status &&
    !status.ready &&
    (status.block_reason === "subscription_missing" || status.block_reason === "subscription_inactive");
  const hasMoments = Boolean(status?.last_moment_at);
  const ready = status?.ready ?? false;

  return (
    <section id="echo" className="esi-echo-card" aria-label="Echo">
      <div className="esi-echo-card__head">
        <p className="esi-echo-card__eyebrow">Echo</p>
        <h2 className="esi-echo-card__title">Travel through your model&apos;s timeline</h2>
      </div>

      {checkoutSuccess && activating ? (
        <p className="esi-echo-card__banner">
          Payment received Pro is activating. Echo unlocks as soon as Stripe confirms.
        </p>
      ) : null}

      {checkoutSuccess && timedOut && needsSubscription ? (
        <p className="esi-echo-card__banner">
          Payment may still be confirming.{" "}
          <button type="button" className="esi-echo-card__link-btn" onClick={() => window.location.reload()}>
            Refresh
          </button>{" "}
          or open{" "}
          <Link href="/account/plan?checkout=success" className="esi-echo-card__link-btn">
            Plan
          </Link>
          .
        </p>
      ) : null}

      {checkoutSuccess && ready ? (
        <p className="esi-echo-card__banner">
          Payment received Echo is included with your beta. Follow the steps below to authorize this PC
          and install Echo in Rhino, then run <code className="text-xs">OooConnect</code> on a saved file.
        </p>
      ) : null}

      {loading ? (
        <p className="esi-echo-card__body">
          {checkoutSuccess && activating ? "Activating Pro…" : "Loading Echo…"}
        </p>
      ) : loadError ? (
        <p className="esi-echo-card__body">
          Could not load Echo status.{" "}
          <button type="button" className="esi-echo-card__link-btn" onClick={() => window.location.reload()}>
            Retry
          </button>
        </p>
      ) : needsSubscription ? (
        <>
          <p className="esi-echo-card__body">
            Echo keeps a moment-by-moment timeline of your Rhino model so you can land on any point in
            its history. Included with the Esi beta compatible with Rhino 7 and 8 on Windows.
          </p>
          <Link href="/account/plan" className="esi-echo-card__cta">
            Unlock Echo
          </Link>
        </>
      ) : hasMoments ? (
        <>
          <p className="esi-echo-card__body">
            Your timeline is growing last moment {timeAgo(status!.last_moment_at!)}
            {status!.last_moment_label ? ` (${status!.last_moment_label})` : ""}.
          </p>
          <div className="esi-echo-card__actions">
            <Link href="/studio" className="esi-echo-card__cta">
              Open Time Machine
            </Link>
            <button
              type="button"
              className="esi-echo-card__link-btn"
              onClick={() => setSetupOpen((v) => !v)}
            >
              {setupOpen ? "Hide setup" : "Set up another PC"}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="esi-echo-card__body">
            Your timeline has not started on this PC yet. Set up once per computer, connect in Rhino,
            and each edit becomes a moment you can return to in Time Machine.
          </p>
          <div className="esi-echo-card__actions">
            <button
              type="button"
              className="esi-echo-card__cta esi-echo-card__cta--button"
              onClick={() => setSetupOpen(true)}
            >
              Set up this PC
            </button>
            <span className="esi-echo-card__hint">Rhino 7 &amp; 8 · Windows</span>
          </div>
        </>
      )}

      <details className="esi-echo-card__details">
        <summary>What is Echo?</summary>
        <p>
          Echo is your model&apos;s memory powered by OOO. While you work in Rhino, each change is
          recorded as a moment on a timeline. Open Time Machine to travel back and land on any moment
          exactly as it was. Your team sees the same timeline in Studio.
        </p>
      </details>

      {setupOpen && ready ? (
        <div className="esi-echo-card__setup">
          {sessionLoading && !session ? (
            <p className="esi-echo-card__body">Preparing setup…</p>
          ) : (
            <RhinoConnectWizard session={session} />
          )}
        </div>
      ) : setupOpen && status && !ready ? (
        <div className="esi-echo-card__setup">
          <p className="esi-echo-card__body">
            {status.block_reason === "hosted_core_missing"
              ? "Echo cloud is not configured on this site yet. Try again shortly or contact support."
              : status.block_reason === "subscription_missing" ||
                  status.block_reason === "subscription_inactive"
                ? "Active beta subscription required before setup."
                : "Echo is not ready for this account yet."}
          </p>
          {(status.block_reason === "subscription_missing" ||
            status.block_reason === "subscription_inactive") && (
            <Link href="/account/plan" className="esi-echo-card__cta">
              Go to Billing
            </Link>
          )}
        </div>
      ) : null}
    </section>
  );
}
