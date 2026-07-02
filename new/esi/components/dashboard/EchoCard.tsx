"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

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
 * Dashboard card for Echo — your model's memory. Three states:
 * no timeline yet → set up; set up but no moments → model in Rhino;
 * moments arriving → timeline is growing, link to Time Machine.
 */
export function EchoCard() {
  const [status, setStatus] = useState<EchoStatus | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/echo/status", { credentials: "include", cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as EchoStatus;
        if (!cancelled) setStatus(json);
      } catch {
        // card silently stays in loading state; dashboard must not break
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!status?.signed_in) return null;

  const needsSubscription =
    !status.ready &&
    (status.block_reason === "subscription_missing" || status.block_reason === "subscription_inactive");
  const hasMoments = Boolean(status.last_moment_at);

  return (
    <section className="esi-echo-card" aria-label="Echo">
      <div className="esi-echo-card__head">
        <p className="esi-echo-card__eyebrow">Echo</p>
        <h2 className="esi-echo-card__title">Your model&apos;s memory</h2>
      </div>

      {needsSubscription ? (
        <>
          <p className="esi-echo-card__body">
            Echo keeps every moment of your model so you can travel back to any of them. Included with
            the Esi beta — works inside Rhino 7 and 8.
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
            <Link href="/get-ooo" className="esi-echo-card__link">
              Set up another PC
            </Link>
          </div>
        </>
      ) : (
        <>
          <p className="esi-echo-card__body">
            Echo remembers every moment of your model, so you can travel back to any of them. Set up
            this PC, then model in Rhino — your first moment will appear here.
          </p>
          <div className="esi-echo-card__actions">
            <Link href="/get-ooo" className="esi-echo-card__cta">
              Set up this PC
            </Link>
            <span className="esi-echo-card__hint">Works inside Rhino 7 &amp; 8</span>
          </div>
        </>
      )}
    </section>
  );
}
