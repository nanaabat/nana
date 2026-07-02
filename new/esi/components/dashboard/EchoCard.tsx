"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { RhinoConnectWizard } from "@/components/rhino/RhinoConnectWizard";
import type { OooSessionPayload } from "@/lib/ooo/session";

type EchoStatus = {
  signed_in: boolean;
  ready?: boolean;
  block_reason?: string | null;
  last_moment_at?: string | null;
  last_moment_label?: string | null;
};

function timeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.floor(ms / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

/**
 * Dashboard card for Echo — travel through your model's timeline.
 * Setup lives here (no separate page). Time-travel language only — never "listening".
 */
export function EchoCard() {
  const searchParams = useSearchParams();
  const openFromUrl = searchParams.get("echo") === "setup";
  const checkoutSuccess = searchParams.get("checkout") === "success";

  const [status, setStatus] = useState<EchoStatus | null>(null);
  const [setupOpen, setSetupOpen] = useState(openFromUrl || checkoutSuccess);
  const [session, setSession] = useState<OooSessionPayload | null>(null);
  const [sessionLoading, setSessionLoading] = useState(false);

  useEffect(() => {
    if (openFromUrl || checkoutSuccess) setSetupOpen(true);
  }, [openFromUrl, checkoutSuccess]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/echo/status", { credentials: "include", cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as EchoStatus;
        if (!cancelled) setStatus(json);
      } catch {
        // card silently stays empty; dashboard must not break
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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
      } catch {
        // wizard shows without endpoint line
      } finally {
        if (!cancelled) setSessionLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setupOpen, status?.ready]);

  if (!status?.signed_in) return null;

  const needsSubscription =
    !status.ready &&
    (status.block_reason === "subscription_missing" || status.block_reason === "subscription_inactive");
  const hasMoments = Boolean(status.last_moment_at);

  return (
    <section id="echo" className="esi-echo-card" aria-label="Echo">
      <div className="esi-echo-card__head">
        <p className="esi-echo-card__eyebrow">Echo</p>
        <h2 className="esi-echo-card__title">Travel through your model&apos;s timeline</h2>
      </div>

      {checkoutSuccess && status.ready ? (
        <p className="esi-echo-card__banner">
          Payment received — Echo is included with your beta. Set up this PC below, then open Rhino and
          run <code className="text-xs">OooConnect</code> on a saved file.
        </p>
      ) : null}

      {needsSubscription ? (
        <>
          <p className="esi-echo-card__body">
            Echo keeps a moment-by-moment timeline of your Rhino model so you can land on any point in
            its history. Included with the Esi beta — compatible with Rhino 7 and 8 on Windows.
          </p>
          <Link href="/billing" className="esi-echo-card__cta">
            Unlock Echo
          </Link>
        </>
      ) : hasMoments ? (
        <>
          <p className="esi-echo-card__body">
            Your timeline is growing — last moment {timeAgo(status.last_moment_at!)}
            {status.last_moment_label ? ` (${status.last_moment_label})` : ""}.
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
          Echo is your model&apos;s memory — powered by OOO. While you work in Rhino, each change is
          recorded as a moment on a timeline. Open Time Machine to travel back and land on any moment
          exactly as it was. Your team sees the same timeline in Studio.
        </p>
      </details>

      {setupOpen && status.ready ? (
        <div className="esi-echo-card__setup">
          {sessionLoading && !session ? (
            <p className="esi-echo-card__body">Preparing setup…</p>
          ) : (
            <RhinoConnectWizard session={session} />
          )}
        </div>
      ) : null}
    </section>
  );
}
