"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { EchoHostSetupTabs } from "@/components/echo/EchoHostSetupTabs";
import type { OooSessionPayload } from "@/lib/ooo/session";

type EchoStatus = {
  signed_in: boolean;
  ready?: boolean;
  block_reason?: string | null;
  last_moment_at?: string | null;
  last_moment_label?: string | null;
};

type Props = {
  /** From server layout: card renders immediately instead of staying invisible. */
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
  useEffect(() => {
    if (openFromUrl || checkoutSuccess || defaultSetupOpen) setSetupOpen(true);
  }, [openFromUrl, checkoutSuccess, defaultSetupOpen]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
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
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const ready = status?.ready ?? false;
  // Billing/staff OK but Core URL unset: still allow EchoSetup download on this host.
  const canDownloadSetup =
    ready || status?.block_reason === "hosted_core_missing";

  useEffect(() => {
    if (!setupOpen || !canDownloadSetup) return;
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
  }, [setupOpen, canDownloadSetup]);

  const showCard = signedIn || status?.signed_in;
  if (!showCard) return null;

  const loading = !status && !loadError;
  const needsSubscription =
    status &&
    !status.ready &&
    (status.block_reason === "subscription_missing" || status.block_reason === "subscription_inactive");
  const hasMoments = Boolean(status?.last_moment_at);

  return (
    <section id="echo" className="esi-echo-card" aria-label="Echo">
      <div className="esi-echo-card__head">
        <p className="esi-echo-card__eyebrow">Echo</p>
        <h2 className="esi-echo-card__title">Time machine for your model</h2>
      </div>

      {checkoutSuccess && ready ? (
        <p className="esi-echo-card__banner">Payment received. Install Dood, then Connect in CAD.</p>
      ) : null}

      {loading ? (
        <p className="esi-echo-card__body">Loading Echo…</p>
      ) : loadError ? (
        <p className="esi-echo-card__body">
          Could not load Echo.{" "}
          <button type="button" className="esi-echo-card__link-btn" onClick={() => window.location.reload()}>
            Retry
          </button>
        </p>
      ) : needsSubscription ? (
        <>
          <p className="esi-echo-card__body">Seals, Capture, and Land in CAD.</p>
          <Link href="/billing" className="esi-echo-card__cta">
            Unlock Echo
          </Link>
        </>
      ) : hasMoments ? (
        <>
          <p className="esi-echo-card__body">
            Last moment {timeAgo(status!.last_moment_at!)}
            {status!.last_moment_label ? ` (${status!.last_moment_label})` : ""}.
          </p>
          <div className="esi-echo-card__actions">
            <Link href="/studio" className="esi-echo-card__cta">
              Chronicle
            </Link>
            <Link href="/echo/seals" className="esi-echo-card__link">
              Seals
            </Link>
            <Link href="/dood" className="esi-echo-card__link">
              Dood
            </Link>
          </div>
        </>
      ) : (
        <>
          <p className="esi-echo-card__body">Install Dood, Connect, then scrub and Land.</p>
          <div className="esi-echo-card__actions">
            <Link href="/dood" className="esi-echo-card__cta">
              Install Dood
            </Link>
            <Link href="/studio" className="esi-echo-card__link">
              Chronicle
            </Link>
          </div>
        </>
      )}

      <details className="esi-echo-card__details">
        <summary>What is Echo?</summary>
        <p>Your model&apos;s timeline in CAD. Scrub to preview. Land to travel.</p>
      </details>

      {setupOpen && canDownloadSetup ? (
        <div className="esi-echo-card__setup flex flex-col gap-6">
          <p className="esi-echo-card__body">
            Install from{" "}
            <Link href="/dood" className="esi-echo-card__link">
              Dood
            </Link>
            .
          </p>
          {sessionLoading && !session ? (
            <p className="esi-echo-card__body">Preparing…</p>
          ) : (
            <EchoHostSetupTabs session={session} />
          )}
        </div>
      ) : setupOpen && status && !canDownloadSetup ? (
        <div className="esi-echo-card__setup">
          <p className="esi-echo-card__body">
            {status.block_reason === "subscription_missing" ||
            status.block_reason === "subscription_inactive"
              ? "Active beta subscription required before setup."
              : "Echo is not ready for this account yet."}
          </p>
          {(status.block_reason === "subscription_missing" ||
            status.block_reason === "subscription_inactive") && (
            <Link href="/billing" className="esi-echo-card__cta">
              Go to Billing
            </Link>
          )}
        </div>
      ) : null}

    </section>
  );
}
