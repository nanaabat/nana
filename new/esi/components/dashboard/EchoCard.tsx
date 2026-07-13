"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { EchoHostSetupTabs } from "@/components/echo/EchoHostSetupTabs";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import type { OooSessionPayload } from "@/lib/ooo/session";
import type { ProjectWithMeta } from "@/types/project";

type EchoStatus = {
  signed_in: boolean;
  ready?: boolean;
  block_reason?: string | null;
  last_moment_at?: string | null;
  last_moment_label?: string | null;
};

type Props = {
  /** From server layout — card renders immediately instead of staying invisible. */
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
  const [vaults, setVaults] = useState<ProjectWithMeta[]>([]);
  const [forkProject, setForkProject] = useState<ProjectWithMeta | null>(null);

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

  useEffect(() => {
    if (!(signedIn || status?.signed_in)) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/projects", { credentials: "include", cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as ProjectWithMeta[];
        if (!cancelled && Array.isArray(json)) setVaults(json.slice(0, 12));
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [signedIn, status?.signed_in]);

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
        <h2 className="esi-echo-card__title">Travel through your model&apos;s timeline</h2>
      </div>

      {checkoutSuccess && ready ? (
        <p className="esi-echo-card__banner">
          Payment received — Echo is included with your beta. Pick your host below (Rhino or Revit),
          authorize this PC, then run Connect on a saved file.
        </p>
      ) : null}

      {loading ? (
        <p className="esi-echo-card__body">Loading Echo…</p>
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
            Echo keeps a moment-by-moment timeline of your model so you can land on any point in
            its history. Included with the Esi beta — Rhino, Revit, and more hosts share one Echo
            cloud on Render.
          </p>
          <Link href="/billing" className="esi-echo-card__cta">
            Unlock Echo
          </Link>
        </>
      ) : hasMoments ? (
        <>
          <p className="esi-echo-card__body">
            Your timeline is growing — last moment {timeAgo(status!.last_moment_at!)}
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
            Your timeline has not started on this PC yet. Set up once per computer per host, connect
            in your CAD app, and each edit becomes a moment you can return to in Time Machine.
          </p>
          <div className="esi-echo-card__actions">
            <button
              type="button"
              className="esi-echo-card__cta esi-echo-card__cta--button"
              onClick={() => setSetupOpen(true)}
            >
              Set up this PC
            </button>
            <span className="esi-echo-card__hint">Rhino · Revit · Illustrator</span>
          </div>
        </>
      )}

      {vaults.length > 0 && !needsSubscription ? (
        <div className="esi-echo-card__vaults">
          <p className="esi-echo-card__vaults-label">Your vaults — fork keeps OOO History</p>
          <ul className="esi-echo-card__vault-list">
            {vaults.map((v) => (
              <li key={v.id} className="esi-echo-card__vault-row">
                <Link href={`/projects/${v.id}`} className="esi-echo-card__vault-title">
                  {v.title || "Untitled vault"}
                </Link>
                <div className="esi-echo-card__vault-actions">
                  <Link href={`/studio?vault=${encodeURIComponent(v.id)}`} className="esi-echo-card__link-btn">
                    Time Machine
                  </Link>
                  <button
                    type="button"
                    className="esi-echo-card__link-btn"
                    onClick={() => setForkProject(v)}
                  >
                    Fork
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <details className="esi-echo-card__details">
        <summary>What is Echo?</summary>
        <p>
          Echo is your model&apos;s memory — powered by OOO on Render. While you work in Rhino,
          Revit, Illustrator, or other hosts, each change is recorded as a moment on one timeline. Open Time Machine to
          travel back and land on any moment exactly as it was. Fork from Echo, Time Machine, Explore, or Rhino —
          same history copy everywhere.
        </p>
      </details>

      {setupOpen && canDownloadSetup ? (
        <div className="esi-echo-card__setup flex flex-col gap-6">
          {!ready && status?.block_reason === "hosted_core_missing" ? (
            <p className="esi-echo-card__body">
              You can download EchoSetup now. Cloud connect may wait until OOO Core is wired on this
              site.
            </p>
          ) : null}
          <p className="esi-echo-card__body">
            Echo Setup writes access + refresh tokens to this PC so Rhino can resume History after
            long idle without connecting again. Download while signed in on this site
            (tryesi.com, staging, or local).
          </p>
          {sessionLoading && !session ? (
            <p className="esi-echo-card__body">Preparing setup…</p>
          ) : (
            <>
              <EchoHostSetupTabs session={session} />
            </>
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

      <ForkVaultModal
        open={Boolean(forkProject)}
        onClose={() => setForkProject(null)}
        parentProjectId={forkProject?.id ?? ""}
        parentTitle={forkProject?.title}
      />
    </section>
  );
}
