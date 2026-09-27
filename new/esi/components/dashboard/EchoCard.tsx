"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { EchoHostSetupTabs } from "@/components/echo/EchoHostSetupTabs";
import type { OooSessionPayload } from "@/lib/ooo/session";
import { DOOD_NAME } from "@/lib/ooo/dood";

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
      <h2 className="esi-echo-card__title">Echo</h2>

      {checkoutSuccess && ready ? (
        <p className="esi-echo-card__banner">Paid</p>
      ) : null}

      {loading ? (
        <p className="esi-echo-card__body">…</p>
      ) : loadError ? (
        <p className="esi-echo-card__body">
          <button type="button" className="esi-echo-card__link-btn" onClick={() => window.location.reload()}>
            Retry
          </button>
        </p>
      ) : needsSubscription ? (
        <Link href="/billing" className="esi-echo-card__cta">
          Plan
        </Link>
      ) : hasMoments ? (
        <div className="esi-echo-card__actions">
          <Link href="/studio" className="esi-echo-card__cta">
            Chronicle
          </Link>
          <Link href="/echo/seals" className="esi-echo-card__link">
            Seals
          </Link>
          <Link href="/dood" className="esi-echo-card__link">
            {DOOD_NAME}
          </Link>
        </div>
      ) : (
        <div className="esi-echo-card__actions">
          <Link href="/dood" className="esi-echo-card__cta">
            {DOOD_NAME}
          </Link>
          <Link href="/studio" className="esi-echo-card__link">
            Chronicle
          </Link>
        </div>
      )}

      {setupOpen && canDownloadSetup ? (
        <div className="esi-echo-card__setup flex flex-col gap-6">
          {sessionLoading && !session ? (
            <p className="esi-echo-card__body">…</p>
          ) : (
            <EchoHostSetupTabs session={session} />
          )}
        </div>
      ) : setupOpen && status && !canDownloadSetup ? (
        <div className="esi-echo-card__setup">
          <Link href="/billing" className="esi-echo-card__cta">
            Plan
          </Link>
        </div>
      ) : null}
    </section>
  );
}
