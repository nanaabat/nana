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

export function GosCliDownloadExperience({
  isLoggedIn = false,
  hasPaidAccess = false,
}: GosCliDownloadExperienceProps) {
  const checkoutHref = buildCheckoutPath({ product: "gos", cycle: "monthly" });
  const preferUnix = useMemo(() => detectUnix(), []);
  const [platform, setPlatform] = useState<"windows" | "unix">(preferUnix ? "unix" : "windows");
  const [setupStarted, setSetupStarted] = useState(false);

  const setupHref =
    platform === "unix"
      ? `${GOS_CLI_SETUP_API}?platform=unix`
      : `${GOS_CLI_SETUP_API}?platform=windows`;
  const setupFilename =
    platform === "unix" ? "GosCliSetup.sh" : "GosCliSetup.cmd";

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
          One setup installs the terminal client for Seal, Pull, Zip, and status on this machine.
          Most people use Desk or Desktop instead. Needs Node 18+ and a paid GOS account ($
          {GOS_CORE_MONTHLY_USD}/mo list price).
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
        <a
          href={setupHref}
          download={setupFilename}
          className="inline-flex items-center justify-center rounded-[var(--esi-workspace-radius-sm)] bg-[var(--esi-accent)] px-6 py-3 text-sm font-semibold text-[var(--esi-on-accent)]"
          onClick={() => setSetupStarted(true)}
        >
          Download setup
        </a>
        {!hasPaidAccess ? (
          <Link
            href={isLoggedIn ? checkoutHref : `${BEGIN_PATH}?next=${encodeURIComponent(checkoutHref)}`}
            className="inline-flex items-center justify-center rounded-[var(--esi-workspace-radius-sm)] border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] px-6 py-3 text-sm font-semibold text-[var(--esi-text)]"
          >
            {isLoggedIn ? "Subscribe to GOS" : "Get started"}
          </Link>
        ) : (
          <Link
            href="/workspace"
            className="inline-flex items-center justify-center rounded-[var(--esi-workspace-radius-sm)] border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] px-6 py-3 text-sm font-semibold text-[var(--esi-text)]"
          >
            Open workspace
          </Link>
        )}
      </div>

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
            Run <code className="text-[var(--esi-text)]">{setupFilename}</code>
            {platform === "windows"
              ? ". It installs GOS CLI and sets ESI_WEB_ORIGIN."
              : ". It installs GOS CLI under ~/.local/share/esi/gos-cli."}
          </li>
          <li>
            {hasPaidAccess
              ? "Copy a vault id from Workspace."
              : "Subscribe to GOS, then copy a vault id from Workspace."}
          </li>
          <li>
            Set <code className="text-[var(--esi-text)]">ESI_ACCESS_TOKEN</code> to your signed-in
            Esi Bearer JWT (new terminal after Windows setup).
          </li>
          <li>
            Connect a folder:{" "}
            <code className="text-[var(--esi-text)]">gos init --vault &lt;vault-id&gt;</code> then{" "}
            <code className="text-[var(--esi-text)]">gos seal ./model.3dm</code>.
          </li>
        </ol>
      </section>

      <p className="text-sm text-[var(--esi-text-muted)]">
        Prefer a zip only?{" "}
        <a href={GOS_CLI_DOWNLOAD_API} download={GOS_CLI_ZIP_FILENAME} className="underline underline-offset-2">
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
