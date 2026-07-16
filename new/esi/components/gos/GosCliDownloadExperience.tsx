"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  GOS_CLI_DOWNLOAD_API,
  GOS_CLI_SETUP_API,
  GOS_CLI_ZIP_FILENAME,
  GOS_CORE_MONTHLY_USD,
} from "@/lib/constants/gos";
import { BEGIN_PATH } from "@/lib/auth/returning-visitor";
import { buildCheckoutPath } from "@/lib/pricing/tiers";

type GosCliDownloadExperienceProps = {
  isLoggedIn?: boolean;
  hasPaidAccess?: boolean;
};

function detectUnix(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /Mac|Linux|X11/i.test(ua) && !/Windows/i.test(ua);
}

async function downloadSetup(url: string, filename: string) {
  const res = await fetch(url, { credentials: "include", cache: "no-store" });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
    throw new Error(data.message || data.error || `Setup download failed (${res.status})`);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

export function GosCliDownloadExperience({
  isLoggedIn = false,
  hasPaidAccess = false,
}: GosCliDownloadExperienceProps) {
  const checkoutHref = buildCheckoutPath({ product: "gos", cycle: "monthly" });
  const preferUnix = useMemo(() => detectUnix(), []);
  const [platform, setPlatform] = useState<"windows" | "unix">(preferUnix ? "unix" : "windows");
  const [setupStarted, setSetupStarted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setupFilename =
    platform === "unix" ? "GosCliSetup.sh" : "GosCliSetup.cmd";
  const setupHref =
    platform === "unix"
      ? `${GOS_CLI_SETUP_API}?platform=unix`
      : `${GOS_CLI_SETUP_API}?platform=windows`;

  async function onDownloadSetup() {
    setError(null);
    setLoading(true);
    try {
      await downloadSetup(setupHref, setupFilename);
      setSetupStarted(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not download setup");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="esi-gos-cli-download space-y-8">
      <header className="space-y-3">
        <p className="text-sm font-medium uppercase tracking-[0.08em] text-[var(--esi-text-muted)]">
          Optional · Terminal
        </p>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--esi-text)]">
          Set up GOS CLI
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-[var(--esi-text-muted)]">
          Sign in, download setup, and run it. Setup installs the CLI and authorizes this machine
          for your account (credentials stay private on your PC). Most people use Desk or Desktop
          instead. Needs Node 18+ and GOS (${GOS_CORE_MONTHLY_USD}/mo list price).
        </p>
      </header>

      <div
        className="inline-flex rounded-[var(--esi-workspace-radius-sm)] border border-[var(--esi-border-subtle)] p-1"
        role="group"
        aria-label="Setup platform"
      >
        <button
          type="button"
          className={`rounded-[calc(var(--esi-workspace-radius-sm)-2px)] px-3 py-1.5 text-sm font-medium ${
            platform === "windows"
              ? "bg-[var(--esi-accent)] text-[var(--esi-on-accent)]"
              : "text-[var(--esi-text-muted)]"
          }`}
          onClick={() => setPlatform("windows")}
        >
          Windows
        </button>
        <button
          type="button"
          className={`rounded-[calc(var(--esi-workspace-radius-sm)-2px)] px-3 py-1.5 text-sm font-medium ${
            platform === "unix"
              ? "bg-[var(--esi-accent)] text-[var(--esi-on-accent)]"
              : "text-[var(--esi-text-muted)]"
          }`}
          onClick={() => setPlatform("unix")}
        >
          macOS / Linux
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        {isLoggedIn && hasPaidAccess ? (
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-[var(--esi-workspace-radius-sm)] bg-[var(--esi-accent)] px-6 py-3 text-sm font-semibold text-[var(--esi-on-accent)] disabled:opacity-60"
            disabled={loading}
            onClick={() => void onDownloadSetup()}
          >
            {loading ? "Preparing setup…" : "Download setup"}
          </button>
        ) : (
          <Link
            href={
              isLoggedIn
                ? checkoutHref
                : `${BEGIN_PATH}?next=${encodeURIComponent("/gos/setup")}`
            }
            className="inline-flex items-center justify-center rounded-[var(--esi-workspace-radius-sm)] bg-[var(--esi-accent)] px-6 py-3 text-sm font-semibold text-[var(--esi-on-accent)]"
          >
            {isLoggedIn ? "Subscribe to GOS" : "Sign in to set up"}
          </Link>
        )}
        {hasPaidAccess ? (
          <Link
            href="/workspace"
            className="inline-flex items-center justify-center rounded-[var(--esi-workspace-radius-sm)] border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] px-6 py-3 text-sm font-semibold text-[var(--esi-text)]"
          >
            Open workspace
          </Link>
        ) : null}
      </div>

      {error ? <p className="text-sm text-[var(--esi-text)]">{error}</p> : null}

      {setupStarted ? (
        <p className="text-sm text-[var(--esi-text-muted)]">
          Setup download started. Run {setupFilename}
          {platform === "windows" ? " (double-click)" : " in a terminal"}, then finish the steps
          below.
        </p>
      ) : null}

      <section className="space-y-3 rounded-[var(--esi-workspace-radius)] bg-[var(--esi-surface)] p-5">
        <h2 className="text-base font-semibold text-[var(--esi-text)]">Setup steps</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-[var(--esi-text-muted)]">
          <li>
            {hasPaidAccess
              ? "Sign in on tryesi.com (admins do not need a GOS subscription)."
              : "Sign in on tryesi.com with a GOS subscription (admins skip payroll)."}
          </li>
          <li>
            Download setup here, then run{" "}
            <code className="text-[var(--esi-text)]">{setupFilename}</code>. It installs GOS CLI
            and stores private credentials on this machine only.
          </li>
          <li>Copy a vault id from Workspace.</li>
          <li>
            In a new terminal:{" "}
            <code className="text-[var(--esi-text)]">gos init --vault &lt;vault-id&gt;</code> then{" "}
            <code className="text-[var(--esi-text)]">gos seal ./model.3dm</code>.
          </li>
        </ol>
      </section>

      <p className="text-sm text-[var(--esi-text-muted)]">
        Package only (no auth):{" "}
        <a
          href={GOS_CLI_DOWNLOAD_API}
          download={GOS_CLI_ZIP_FILENAME}
          className="underline underline-offset-2"
        >
          Download {GOS_CLI_ZIP_FILENAME}
        </a>
        . Prefer the app?{" "}
        <Link href="/download/desktop" className="underline underline-offset-2">
          Download Esi Desktop
        </Link>
        .
      </p>
    </div>
  );
}
